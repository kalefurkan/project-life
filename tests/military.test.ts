import {randomUUID} from 'node:crypto';
import {describe,expect,test,vi} from 'vitest';
import {militaryRetirement,militaryRules,militaryTaskKinds,professions,seniority} from '../packages/game-config/src/index';
import {workplaces} from '../packages/world-system/src/index';
import {createServer} from '../apps/game-server/src/server';
import {boardOf} from '../apps/game-server/src/military';
import {grow,place,teach,testDb} from './support';

describe('§26 barracks duties',()=>{
  test('the board of a slot is the same everywhere and covers the duties of the plan',()=>{
    expect(boardOf(42)).toEqual(boardOf(42));
    expect(boardOf(42)).toHaveLength(militaryRules.perSlot);
    expect(Object.keys(militaryTaskKinds)).toEqual(['training','fitness','security','logistics','personnel','organization','disaster','npc']);
    const seen=new Set(Array.from({length:8},(_,slot)=>boardOf(slot).map(item=>item.kind)).flat());
    expect(seen.size).toBe(8);
    expect(seniority('nco',0)).toBeGreaterThan(seniority('enlisted',3));
    expect(seniority('officer',0)).toBeGreaterThan(seniority('nco',4));
  });

  const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;
  run('a captain assigns duties to juniors only, free duties open later, and duties are solved at the barracks',async()=>{
    const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'}, db=testDb();
    try {
      const sign=async(name:string)=>{
        const r=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Army-test-passphrase-5'}});
        const headers={...write,cookie:String(r.headers['set-cookie']).split(';')[0]};
        const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}})).json().character.id as string;
        await server.inject({method:'GET',url:'/api/life',headers});
        return {headers,id};
      };
      const hire=async(id:string,track:string,rank:number,shift=true)=>{
        const {rows:[job]}=await db.query("INSERT INTO profession_employments(character_id,profession) VALUES ($1,'soldier') RETURNING id",[id]);
        await db.query("INSERT INTO profession_progress(character_id,profession,track,rank) VALUES ($1,'soldier',$2,$3)",[id,track,rank]);
        if(shift) await db.query('INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) SELECT $1,$2,floor(d),0,d,d+1,d FROM (SELECT game_days_now()::float8 AS d) t',[id,job.id]);
      };
      const act=async(who:{headers:Record<string,string>},body:object)=>{const r=await server.inject({method:'POST',url:'/api/military/action',headers:who.headers,payload:body});return {status:r.statusCode,body:r.json()};};
      const view=async(who:{headers:Record<string,string>})=>(await server.inject({method:'GET',url:'/api/military',headers:who.headers})).json();
      // Old duties in the shared test database would crowd the board; start each run on a clean one.
      await db.query('DELETE FROM military_tasks');
      const captain=await sign('Murat Yüce'), lieutenant=await sign('Defne Ak'), sergeant=await sign('Cem Tan'), major=await sign('Ufuk Er');
      expect((await view(captain)).onDuty).toBe(false);
      await hire(captain.id,'officer',3);await hire(lieutenant.id,'officer',1);await hire(sergeant.id,'nco',4);await hire(major.id,'officer',4);
      const board=await view(captain);
      expect(board.canAssign).toBe(true);
      expect(board.me.title).toBe('Yüzbaşı');
      const juniors=board.subordinates.map((item:{id:string})=>item.id);
      expect(juniors).toEqual(expect.arrayContaining([lieutenant.id,sergeant.id]));
      expect(juniors).not.toContain(major.id);
      const [first,second,third]=board.board;
      // A lieutenant cannot assign; nobody assigns upwards.
      expect((await act(lieutenant,{kind:'assign',task:first.id,target:sergeant.id})).body.code).toBe('MILITARY_RANK');
      expect((await act(captain,{kind:'assign',task:first.id,target:major.id})).body.code).toBe('MILITARY_NOT_JUNIOR');
      expect((await act(captain,{kind:'assign',task:first.id,target:lieutenant.id})).status).toBe(200);
      expect((await act(captain,{kind:'assign',task:first.id,target:sergeant.id})).body.code).toBe('MILITARY_TASK_TAKEN');
      expect((await act(captain,{kind:'assign',task:second.id,target:lieutenant.id})).body.code).toBe('MILITARY_BUSY');
      // Taking a free duty waits until the superiors had their minutes, then anyone on duty may.
      const start=Math.floor(Date.now()/60000/militaryRules.slotMinutes)*militaryRules.slotMinutes*60000;
      if(Date.now()<start+militaryRules.freeAfterMinutes*60000) expect((await act(sergeant,{kind:'take',task:second.id})).body.code).toBe('MILITARY_WAIT_ASSIGN');
      vi.useFakeTimers({toFake:['Date'],now:start+(militaryRules.freeAfterMinutes+1)*60000});
      try {expect((await act(sergeant,{kind:'take',task:third.id})).status).toBe(200);}
      finally {vi.useRealTimers();}
      // The duty is solved only inside the barracks, with the right answer, not too fast.
      const mine=await view(lieutenant);
      expect(mine.mine.by).toBe('Murat Yüce');
      const row=(await db.query('SELECT task FROM military_tasks WHERE id=$1',[first.id])).rows[0] as {task:{answer:number[]}};
      await place(lieutenant.headers,{zone:'district',x:0,z:0});
      expect((await act(lieutenant,{kind:'solve',task:first.id,answer:row.task.answer})).body.code).toBe('WRONG_PLACE');
      const barracks=workplaces.barracks;
      await place(lieutenant.headers,{zone:barracks.zone as never,...Object.values(barracks.spots)[0].stand});
      await db.query("UPDATE military_tasks SET taken_at=taken_at-interval '30 seconds' WHERE id=$1",[first.id]);
      expect((await act(lieutenant,{kind:'solve',task:first.id,answer:row.task.answer.map((n:number)=>n+1)})).body.code).toBe('MINI_WRONG');
      const done=await act(lieutenant,{kind:'solve',task:first.id,answer:row.task.answer});
      expect(done.status).toBe(200);
      expect(done.body.history[0]).toMatchObject({by:'Murat Yüce',xp:militaryRules.xp});
      const xp=async(id:string)=>(await db.query("SELECT xp,tasks FROM profession_progress WHERE character_id=$1 AND profession='soldier'",[id])).rows[0];
      expect(await xp(lieutenant.id)).toMatchObject({xp:militaryRules.xp,tasks:1});
      expect(await xp(captain.id)).toMatchObject({xp:militaryRules.assignXp,tasks:0});
      // The duty counts for the open shift like any other: one more duty, the hours since the last mark credited.
      const {rows:[shift]}=await db.query('SELECT duties,worked_hours AS worked FROM work_shifts WHERE character_id=$1 AND ended_at IS NULL',[lieutenant.id]);
      expect(shift.duties).toBe(1);
      expect(shift.worked).toBeGreaterThan(0);
      // Off duty, the board is closed.
      await db.query('UPDATE work_shifts SET ended_at=clock_timestamp() WHERE character_id=$1',[major.id]);
      expect((await act(major,{kind:'take',task:second.id})).body.code).toBe('MILITARY_OFF_DUTY');
    } finally {await server.close();}
  });

  run('a colonel who served long enough retires at any age as an Emekli subay and starts security work without papers',async()=>{
    const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'}, db=testDb();
    try {
      const r=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Army-test-passphrase-5'}});
      const headers={...write,cookie:String(r.headers['set-cookie']).split(';')[0]};
      const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Nail Sarp',outfit:'sage'}})).json().character.id as string;
      await server.inject({method:'GET',url:'/api/life',headers});
      const me=async(body?:object)=>{const res=body?await server.inject({method:'POST',url:'/api/character/action',headers,payload:body}):await server.inject({method:'GET',url:'/api/character/progress',headers});return res.json();};
      const work=async(body?:object)=>{const res=body?await server.inject({method:'POST',url:'/api/work/action',headers,payload:body}):await server.inject({method:'GET',url:'/api/work',headers});return res.json();};
      await grow(headers,22);
      await db.query("INSERT INTO profession_employments(character_id,profession) VALUES ($1,'soldier')",[id]);
      // A colonel short of service still waits for the usual age.
      await db.query("INSERT INTO profession_progress(character_id,profession,track,rank,tasks) VALUES ($1,'soldier','officer',$2,$3)",[id,militaryRetirement.colonelRank,militaryRetirement.colonelTasks-1]);
      expect((await me()).retirement.colonel).toBe(false);
      expect((await me({kind:'retire'})).code).toBe('TOO_YOUNG');
      await db.query("UPDATE profession_progress SET tasks=$2 WHERE character_id=$1 AND profession='soldier'",[id,militaryRetirement.colonelTasks]);
      const terms=(await me()).retirement;
      expect(terms).toMatchObject({colonel:true,age:0,dailyMinor:professions.soldier.retirement.dailyMinor*militaryRetirement.pensionFactor});
      const retired=await me({kind:'retire'});
      expect(retired).toMatchObject({retired:true,retiredAs:'Emekli subay'});
      // Back at work the title stays, and the security posts need no papers and start one title up.
      expect((await me({kind:'return_to_work'})).retiredAs).toBe('Emekli subay');
      const state=await work();
      expect(state.lacking.safety??[]).not.toContain('İş güvenliği uzmanı sertifikası');
      expect((state.lacking.safety??[]).some((item:string)=>/sertifika|lisans|diploma/i.test(item))).toBe(false);
      await db.query("INSERT INTO character_hoods(character_id,hood,reason,points) SELECT $1,unnest($2::text[]),'growth',0 ON CONFLICT DO NOTHING",[id,['district']]);
      expect(state.lacking.security??[]).toEqual(expect.not.arrayContaining([expect.stringMatching(/sertifika|lisans|diploma/i)]));
      await teach(headers,Object.fromEntries(Object.keys(professions.security.skills).map(skill=>[skill,5000])));
      await place(headers,{zone:'jobs',x:0,z:0});
      const hired=await work({kind:'apply',profession:'security'});
      expect(hired.employment?.profession,hired.code).toBe('security');
      expect(hired.contract.position).toBe(professions.security.career[militaryRetirement.startRank].name);
    } finally {await server.close();}
  });
});
