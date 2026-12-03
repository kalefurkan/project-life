import {randomUUID} from 'node:crypto';
import {describe,expect,it,test} from 'vitest';
import {competence,maxSkillLevel,promotionChance,promotionRules,sectorSkills,skillGains,skillLevel,skillLevelXp,skillRules,skills,tradeSkills,type SkillId} from '../packages/game-config/src/index';
import {gainExperience,gainSkills,performance} from '../apps/game-server/src/skills';
import {createServer} from '../apps/game-server/src/server';
import type {LifeState,SkillState} from '../packages/shared/src/index';
import {place,spots,testDb,type At} from './support';

const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;
const room:At={zone:'lodging',x:0,z:0};
async function rig() {
  const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'};
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Skills-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).json().character.id as string;
  const post=async<T>(url:string,payload:object)=>{const r=await server.inject({method:'POST',url,headers,payload});return {status:r.statusCode,body:r.json() as T&{code?:string}};};
  return {server,headers,id,db:testDb() as unknown as Parameters<typeof gainSkills>[0],
    get:async()=>(await server.inject({method:'GET',url:'/api/skills',headers})).json() as SkillState,
    life:(body:object)=>post<LifeState>('/api/life/action',{requestId:randomUUID(),...body}),
    skill:(body:object)=>post<SkillState>('/api/skills/action',body),
    activity:(body:object)=>post<LifeState>('/api/life/activity',body),
    set:(skill:SkillId,level:number)=>testDb().query('INSERT INTO character_skills VALUES ($1,$2,$3) ON CONFLICT (character_id,skill) DO UPDATE SET xp=$3',[id,skill,skillLevelXp(level)]),
    work:async()=>{
      await testDb().query('UPDATE life_state SET fullness=90,hydration=90,energy=90,stress=0,motivation=60 WHERE character_id=$1',[id]);
      await place(headers,spots.market);
      const post1=(body:object)=>post<LifeState>('/api/life/action',{requestId:randomUUID(),...body});
      const shift=(await post1({kind:'start_work'})).body.marketShift!;
      const shelves:Record<string,string>={water:'drinks',apple:'produce',sandwich:'ready-meals'};
      for(const sku of shift.stock) await post1({kind:'place_stock',shiftId:shift.id,sku,shelf:shelves[sku]});
      await testDb().query('UPDATE market_shifts SET ready_at=clock_timestamp() WHERE id=$1',[shift.id]);
      const body={requestId:randomUUID(),kind:'finish_work',shiftId:shift.id};
      const done=await post<LifeState>('/api/life/action',body);
      await post('/api/life/action',body);                  // the same request again must not teach twice
      return done.body;
    }};
}

describe('skill rules',()=>{
  it('has the twenty skills, rising levels and a top',()=>{
    expect(Object.keys(skills)).toHaveLength(20);
    for(let level=1;level<=maxSkillLevel;level++) expect(skillLevel(skillLevelXp(level))).toBe(level);
    expect(skillLevel(skillLevelXp(2)-1)).toBe(1);
    expect(skillLevel(1_000_000)).toBe(maxSkillLevel);
  });
  it('lets no single skill help in every job or decide one alone',()=>{
    for(const list of [tradeSkills,sectorSkills] as Record<string,Record<string,number>>[]) {
      for(const weights of Object.values(list)) {
        expect(Object.values(weights).reduce((a,b)=>a+b,0)).toBeCloseTo(1);
        expect(Math.max(...Object.values(weights))).toBeLessThanOrEqual(.6);
      }
      for(const skill of Object.keys(skills)) expect(Object.values(list).filter(weights=>skill in weights).length).toBeLessThanOrEqual(2);
    }
  });
  it('raises the promotion chance with competence only above the minimum',()=>{
    const title=promotionRules.titles.market[2];
    expect(promotionChance(title,title.competence-.1)).toBe(0);
    expect(promotionChance(title,title.competence)).toBe(50);
    expect(promotionChance(title,title.competence+1)).toBe(75);
    expect(promotionChance(title,10)).toBe(100);
    expect(competence(tradeSkills.market,skill=>skill==='trade'?3:1)).toBe(2);
    expect(skillGains(tradeSkills.market,12)).toEqual({trade:12,communication:7,finance:5});
  });
});

run('work teaches its own skills once, and competence pays more and takes less time',async()=>{
  const r=await rig();
  try {
    expect((await r.get()).skills).toEqual({});
    expect((await r.work()).marketHistory[0].payMinor).toBe(1500);
    expect((await r.get()).skills).toEqual({trade:12,communication:7,finance:5});
    for(const skill of Object.keys(tradeSkills.market) as SkillId[]) await r.set(skill,5);
    const before=await performance(r.db,r.id,'barber'), market=await performance(r.db,r.id,'market');
    expect(before.pay(1000)).toBe(1000);                    // market skills do nothing for a barber
    expect([market.pay(1000),market.seconds(10)]).toEqual([1120,8.4]);
    expect((await r.work()).marketHistory[0].payMinor).toBe(1680);
  } finally {await r.server.close();}
},30000);

run('harder tasks need the skill, and quests and free actions teach a limited amount',async()=>{
  const r=await rig();
  try {
    await testDb().query('UPDATE life_state SET market_xp=20 WHERE character_id=$1',[r.id]);
    await place(r.headers,spots.market);
    expect((await r.life({kind:'start_work',task:'price_check'})).body.code).toBe('SKILL_REQUIRED');
    await r.set('trade',2);
    expect((await r.life({kind:'start_work',task:'price_check'})).status).toBe(200);
    for(let i=0;i<5;i++) await r.life({kind:'deposit',amountMinor:100});
    expect((await r.get()).skills.finance).toBe(4);
    await Promise.all(Array.from({length:9},()=>gainExperience(r.db,r.id,'sport')));
    expect((await r.get()).skills.strength).toBe(20);
    await r.server.inject({method:'POST',url:'/api/character/action',headers:r.headers,payload:{kind:'claim_quest',questId:'save'}});
    await r.server.inject({method:'POST',url:'/api/character/action',headers:r.headers,payload:{kind:'claim_quest',questId:'save'}});
    expect((await r.get()).skills.finance).toBe(10);
  } finally {await r.server.close();}
},30000);

run('study needs the room, time and energy, works for every skill and stops at its limit',async()=>{
  const r=await rig();
  try {
    expect((await r.server.inject({method:'GET',url:'/api/skills'})).statusCode).toBe(401);
    expect((await r.skill({kind:'start_study',skill:'law'})).body.code).toBe('WRONG_PLACE');
    expect((await r.skill({kind:'start_study',skill:'magic'})).status).toBe(400);
    await place(r.headers,room);
    for(const skill of Object.keys(skills)) {
      await testDb().query('UPDATE life_state SET energy=80,motivation=60 WHERE character_id=$1',[r.id]);
      const study=(await r.skill({kind:'start_study',skill})).body.study!;
      expect((await r.skill({kind:'start_study',skill})).body.code).toBe('STUDY_ACTIVE');
      expect((await r.activity({kind:'start',activity:'sleep'})).body.code).toBe('STUDY_ACTIVE');
      expect((await r.skill({kind:'finish_study',id:study.id})).body.code).toBe('STUDY_EARLY');
      await testDb().query('UPDATE study_sessions SET ready_at=clock_timestamp() WHERE id=$1',[study.id]);
      const done=await Promise.all([1,2].map(()=>r.skill({kind:'finish_study',id:study.id})));
      expect(done.map(item=>item.status)).toEqual([200,200]);
      expect(done[0].body.skills[skill]).toBe(skillRules.study.xp);
    }
    const {rows:[row]}=await testDb().query('SELECT energy FROM life_state WHERE character_id=$1',[r.id]);
    expect(row.energy).toBe(72);
    const cancelled=(await r.skill({kind:'start_study',skill:'law'})).body.study!;
    expect((await r.skill({kind:'cancel_study',id:cancelled.id})).body.skills.law).toBe(skillRules.study.xp);
    await testDb().query('UPDATE life_state SET energy=3 WHERE character_id=$1',[r.id]);
    expect((await r.skill({kind:'start_study',skill:'law'})).body.code).toBe('STUDY_TIRED');
    await r.set('law',skillRules.study.maxLevel);
    expect((await r.skill({kind:'start_study',skill:'law'})).body.code).toBe('STUDY_LIMIT');
  } finally {await r.server.close();}
},40000);

run('promotion needs experience and competence, depends on chance and waits after a refusal',async()=>{
  const r=await rig();
  try {
    expect((await r.skill({kind:'promote',trade:'market'})).body.code).toBe('PROMOTION_UNQUALIFIED');
    await testDb().query('UPDATE life_state SET market_xp=500 WHERE character_id=$1',[r.id]);
    expect((await r.get()).careers.market.chance).toBe(0);
    await r.set('trade',4);
    const first=await r.skill({kind:'promote',trade:'market'});
    expect(first.body.careers.market).toMatchObject({rank:1,lastResult:'promoted'});
    expect((await performance(r.db,r.id,'market')).pay(1000)).toBe(1080);       // one level and one title
    expect(first.body.careers.barber.rank).toBe(0);
    await testDb().query("UPDATE character_careers SET last_result='refused',tried_at=tasks WHERE character_id=$1",[r.id]);
    expect((await r.skill({kind:'promote',trade:'market'})).body.code).toBe('PROMOTION_WAIT');
    for(let i=0;i<promotionRules.tasksBetween;i++) await r.work();
    for(const skill of Object.keys(tradeSkills.market) as SkillId[]) await r.set(skill,10);
    expect((await r.get()).careers.market).toMatchObject({tasksToWait:0,chance:100});
    const twice=await Promise.all([1,2].map(()=>r.skill({kind:'promote',trade:'market'})));
    expect(twice.map(item=>item.status).sort()).toEqual([200,409]);
    expect((await r.get()).careers.market.rank).toBe(2);
    expect((await r.skill({kind:'promote',trade:'market'})).body.code).toBe('PROMOTION_TOP');
    await testDb().query('UPDATE characters SET retired_at=now() WHERE id=$1',[r.id]);
    expect((await r.skill({kind:'promote',trade:'office'})).body.code).toBe('RETIRED');
  } finally {await r.server.close();}
},40000);
