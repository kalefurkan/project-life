import {randomUUID} from 'node:crypto';
import {describe,expect,test} from 'vitest';
import {citationRules,policeRules,violations} from '../packages/game-config/src/index';
import {recordChat} from '../apps/game-server/src/chat-log';
import {lotsOf} from '../packages/world-system/src/index';
import {zoneIds} from '../packages/world-system/src/index';
import {createServer} from '../apps/game-server/src/server';
import {incidentsOf} from '../apps/game-server/src/police';
import {place,testDb} from './support';

describe('§25 police incidents',()=>{
  test('the incidents of a slot are the same everywhere and lie on distinct street spots',()=>{
    const a=incidentsOf('district',123), b=incidentsOf('district',123);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
    expect(new Set(a.map(item=>item.spot)).size).toBe(a.length);
  });

  const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;
  run('an officer on duty claims an incident on the spot, files a report and a superior reviews it',async()=>{
    const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'}, db=testDb();
    const sign=async(name:string)=>{
      const r=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Police-test-passphrase-5'}});
      const headers={...write,cookie:String(r.headers['set-cookie']).split(';')[0]};
      const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}})).json().character.id as string;
      await server.inject({method:'GET',url:'/api/life',headers});
      return {headers,id};
    };
    const officer=await sign('Kerem Aydın'), chief=await sign('Selin Kaya');
    const hire=async(id:string,rank:number,shift:boolean)=>{
      const {rows:[job]}=await db.query("INSERT INTO profession_employments(character_id,profession) VALUES ($1,'police') RETURNING id",[id]);
      await db.query("INSERT INTO profession_progress(character_id,profession,rank) VALUES ($1,'police',$2) ON CONFLICT (character_id,profession) DO UPDATE SET rank=$2",[id,rank]);
      if(shift) await db.query('INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) SELECT $1,$2,floor(d),0,d,d+1,d FROM (SELECT game_days_now()::float8 AS d) t',[id,job.id]);
    };
    const act=async(who:{headers:Record<string,string>},body:object)=>{const r=await server.inject({method:'POST',url:'/api/police/action',headers:who.headers,payload:body});return {status:r.statusCode,body:r.json()};};
    const view=async(who:{headers:Record<string,string>})=>(await server.inject({method:'GET',url:'/api/police',headers:who.headers})).json();

    expect((await view(officer)).onDuty).toBe(false);
    await hire(officer.id,1,true);
    const state=await view(officer);
    expect(state.onDuty).toBe(true);
    // Earlier runs on the same database may have taken some incidents of this slot; any open one will do.
    const item=state.incidents[0];
    expect(item).toBeDefined();
    // Far from the incident nothing can be claimed.
    await place(officer.headers,{zone:item.hood,x:item.point.x+30,z:item.point.z});
    expect((await act(officer,{kind:'claim',incident:item.id})).body.code).toBe('WRONG_PLACE');
    await place(officer.headers,{zone:item.hood,...item.point});
    expect((await act(officer,{kind:'claim',incident:item.id})).status).toBe(200);
    const open=(await db.query('SELECT task FROM police_incidents WHERE id=$1',[item.id])).rows[0] as {task:{answer:number[]}};
    // A wrong answer and a too-short report are refused; a quick answer counts as wrong too.
    expect((await act(officer,{kind:'solve',incident:item.id,answer:open.task.answer,report:'kısa'})).body.code).toBe('REPORT_LENGTH');
    await db.query("UPDATE police_incidents SET claimed_at=claimed_at-interval '30 seconds' WHERE id=$1",[item.id]);
    expect((await act(officer,{kind:'solve',incident:item.id,answer:open.task.answer.map((n:number)=>n+1),report:'Taraflar ayrıldı, olay tutanağa geçti.'})).body.code).toBe('MINI_WRONG');
    const solved=await act(officer,{kind:'solve',incident:item.id,answer:open.task.answer,report:'Taraflar ayrıldı, olay tutanağa geçti.'});
    expect(solved.status).toBe(200);
    expect(solved.body.history[0].review).toBeNull();
    const {rows:[xp]}=await db.query("SELECT xp FROM profession_progress WHERE character_id=$1 AND profession='police'",[officer.id]);
    expect(xp.xp).toBeGreaterThanOrEqual(policeRules.xp);
    expect((await db.query('SELECT duties FROM work_shifts WHERE character_id=$1 AND ended_at IS NULL',[officer.id])).rows[0].duties).toBe(1);
    // The officer cannot approve their own report; a Komiser yardımcısı (rank 3) can.
    expect((await act(officer,{kind:'review',incident:item.id,verdict:'approved'})).body.code).toBe('POLICE_RANK');
    await hire(chief.id,3,false);
    const chiefView=await view(chief);
    expect(chiefView.reports.map((r:{id:string})=>r.id)).toContain(item.id);
    expect((await act(chief,{kind:'review',incident:item.id,verdict:'approved'})).status).toBe(200);
    expect((await act(chief,{kind:'review',incident:item.id,verdict:'approved'})).body.code).toBe('REPORT_MISSING');
    expect((await view(officer)).history[0].review).toBe('approved');
    if(item.kind==='lost') {
      const lost=(await view(officer)).lost.find(()=>true);
      expect(lost).toBeDefined();
      expect((await act(officer,{kind:'return_lost',item:lost.id})).body.code).toBe('WRONG_PLACE');
    }
    await server.close();
  },60000);

  run('fines need server evidence and the officer at the person; detention blocks work; complaints need real messages',async()=>{
    const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'}, db=testDb();
    const sign=async(name:string)=>{
      const r=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Police-test-passphrase-5'}});
      const headers={...write,cookie:String(r.headers['set-cookie']).split(';')[0]};
      const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name,outfit:'sage'}})).json().character.id as string;
      await server.inject({method:'GET',url:'/api/life',headers});
      return {headers,id};
    };
    const act=async(who:{headers:Record<string,string>},body:object)=>{const r=await server.inject({method:'POST',url:'/api/police/action',headers:who.headers,payload:body});return {status:r.statusCode,body:r.json()};};
    const view=async(who:{headers:Record<string,string>})=>(await server.inject({method:'GET',url:'/api/police',headers:who.headers})).json();
    const officer=await sign('Murat Demir'), rookie=await sign('Can Öz'), victim=await sign('Deniz Ak'), pest=await sign('Ozan Er'), owner=await sign('Ece Tan');
    const hire=async(id:string,rank:number)=>{
      const job=(await db.query("INSERT INTO profession_employments(character_id,profession) VALUES ($1,'police') RETURNING id",[id])).rows[0];
      await db.query("INSERT INTO profession_progress(character_id,profession,rank) VALUES ($1,'police',$2) ON CONFLICT (character_id,profession) DO UPDATE SET rank=$2",[id,rank]);
      await db.query('INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) SELECT $1,$2,floor(d),0,d,d+1,d FROM (SELECT game_days_now()::float8 AS d) t',[id,job.id]);
    };
    await hire(officer.id,2);await hire(rookie.id,0);
    // Complaints: too few messages are not evidence; five are.
    for(let i=0;i<citationRules.complaintMessages-1;i++) recordChat(pest.id,[victim.id],'Merhaba!');
    expect((await act(victim,{kind:'complain',target:pest.id})).body.code).toBe('COMPLAINT_EVIDENCE');
    recordChat(pest.id,[victim.id],'Merhaba!');
    expect((await view(victim)).complainable.map((p:{id:string})=>p.id)).toContain(pest.id);
    expect((await act(victim,{kind:'complain',target:pest.id})).status).toBe(200);
    expect((await act(victim,{kind:'complain',target:pest.id})).body.code).toBe('COMPLAINT_OPEN');
    // An officer's own complaint is no evidence for that officer.
    for(let i=0;i<citationRules.complaintMessages;i++) recordChat(rookie.id,[officer.id],'Merhaba!');
    expect((await act(officer,{kind:'complain',target:rookie.id})).status).toBe(200);
    // The officer must stand next to the person; a Polis öğrencisi cannot fine at all. A fresh corner each run keeps earlier runs out of the way.
    const bx=-40+Math.random()*60, bz=-30+Math.random()*50;
    await place(officer.headers,{zone:'district',x:bx,z:bz});
    await place(pest.headers,{zone:'district',x:bx+30,z:bz});
    expect((await act(officer,{kind:'cite',target:pest.id,violation:'disorder'})).body.code).toBe('TARGET_FAR');
    await place(pest.headers,{zone:'district',x:bx+0.6,z:bz});
    await place(rookie.headers,{zone:'district',x:bx,z:bz+0.4});
    expect((await act(rookie,{kind:'cite',target:pest.id,violation:'disorder'})).body.code).toBe('POLICE_RANK');
    expect((await act(officer,{kind:'cite',target:rookie.id,violation:'disorder'})).body.code).toBe('EVIDENCE_MISSING');
    // No evidence, no fine: the pest is not standing on anyone's land.
    expect((await act(officer,{kind:'cite',target:pest.id,violation:'trespass'})).body.code).toBe('EVIDENCE_MISSING');
    const near=(await view(officer)).nearby.find((p:{id:string})=>p.id===pest.id);
    expect(near.proven).toEqual(['disorder']);
    // Most of the wallet goes to the bank, so the fine is only partly paid at once.
    const wallet=(await db.query('SELECT balance_minor FROM life_state WHERE character_id=$1',[pest.id])).rows[0].balance_minor as number;
    const keep=5000, bank=await server.inject({method:'POST',url:'/api/life/action',headers:pest.headers,payload:{requestId:randomUUID(),kind:'deposit',amountMinor:wallet-keep}});
    expect(bank.statusCode).toBe(200);
    expect((await act(officer,{kind:'cite',target:pest.id,violation:'disorder',detain:true})).status).toBe(200);
    expect((await act(officer,{kind:'cite',target:pest.id,violation:'disorder'})).body.code).toBe('CITE_REPEAT');
    const mine=await view(pest);
    expect(mine.detainedUntil).not.toBeNull();
    expect(mine.citations[0]).toMatchObject({kind:'disorder',fine:violations.disorder.fineMinor,paid:keep,status:'active'});
    expect((await db.query('SELECT balance_minor FROM life_state WHERE character_id=$1',[pest.id])).rows[0].balance_minor).toBe(0);
    // Detained: no shift, no rented car.
    await db.query("INSERT INTO profession_employments(character_id,profession) VALUES ($1,'market')",[pest.id]);
    const shift=await server.inject({method:'POST',url:'/api/work/action',headers:pest.headers,payload:{kind:'start_shift'}});
    expect(shift.json().code).toBe('DETAINED');
    // The rest is paid later from the wallet.
    expect((await act(pest,{kind:'pay_fine',citation:mine.citations[0].id})).body.code).toBe('INSUFFICIENT_FUNDS');
    expect((await server.inject({method:'POST',url:'/api/life/action',headers:pest.headers,payload:{requestId:randomUUID(),kind:'withdraw',amountMinor:violations.disorder.fineMinor}})).statusCode).toBe(200);
    expect((await act(pest,{kind:'pay_fine',citation:mine.citations[0].id})).status).toBe(200);
    expect((await view(pest)).citations[0].paid).toBe(violations.disorder.fineMinor);
    // Trespass: standing on land someone else owns is evidence.
    const hood=zoneIds.find(id=>{try {return lotsOf(id as never).length>0;} catch {return false;}})!, lot=lotsOf(hood as never)[0];
    await db.query("INSERT INTO properties(id,hood,type,owner_id,use,charged_day) VALUES ($1,$2,'land',$3,'empty',0) ON CONFLICT (id) DO UPDATE SET owner_id=$3,tenant_id=NULL",[lot.id,hood,owner.id]);
    await place(officer.headers,{zone:hood as never,x:lot.x+1,z:lot.z});
    await place(victim.headers,{zone:hood as never,x:lot.x,z:lot.z});
    expect((await act(officer,{kind:'cite',target:victim.id,violation:'trespass'})).status).toBe(200);
    await place(owner.headers,{zone:hood as never,x:lot.x,z:lot.z});
    expect((await act(officer,{kind:'cite',target:owner.id,violation:'trespass'})).body.code).toBe('EVIDENCE_MISSING');

    // Appeals: the fined person appeals once; a judge who is not a party decides; a cancelled fine is refunded.
    const trespass=(await view(victim)).citations[0];
    const before=(await db.query('SELECT balance_minor FROM life_state WHERE character_id=$1',[victim.id])).rows[0].balance_minor as number;
    expect((await act(victim,{kind:'appeal',citation:trespass.id,text:'kısa'})).body.code).toBe('APPEAL_LENGTH');
    expect((await act(victim,{kind:'appeal',citation:trespass.id,text:'Arsanın sınırını bilmiyordum, yoldan geçiyordum.'})).status).toBe(200);
    expect((await act(victim,{kind:'appeal',citation:trespass.id,text:'Arsanın sınırını bilmiyordum, yoldan geçiyordum.'})).body.code).toBe('APPEAL_CLOSED');
    expect((await act(victim,{kind:'pay_fine',citation:trespass.id})).body.code).toBe('FINE_MISSING');
    const judge=await sign('Leyla Şahin');
    expect((await act(judge,{kind:'decide',citation:trespass.id,verdict:'cancelled',text:'Sınır işareti yoktu, kasıt görülmedi.'})).body.code).toBe('JUDGE_ONLY');
    await db.query("INSERT INTO profession_employments(character_id,profession) VALUES ($1,'judge')",[judge.id]);
    expect((await view(judge)).appeals.map((a:{id:number})=>a.id)).toContain(trespass.id);
    expect((await act(judge,{kind:'decide',citation:trespass.id,verdict:'cancelled',text:'kısa'})).body.code).toBe('DECISION_LENGTH');
    expect((await act(judge,{kind:'decide',citation:trespass.id,verdict:'cancelled',text:'Sınır işareti yoktu, kasıt görülmedi.'})).status).toBe(200);
    expect((await act(judge,{kind:'decide',citation:trespass.id,verdict:'upheld',text:'Sınır işareti yoktu, kasıt görülmedi.'})).body.code).toBe('APPEAL_MISSING');
    const after=await view(victim);
    expect(after.citations[0]).toMatchObject({status:'cancelled',decision:'Sınır işareti yoktu, kasıt görülmedi.'});
    expect((await db.query('SELECT balance_minor FROM life_state WHERE character_id=$1',[victim.id])).rows[0].balance_minor).toBe(before+trespass.paid);

    // No judge in time: the server decides on the kept evidence. The disorder complaint still exists, so the fine stands.
    const disorder=(await view(pest)).citations[0];
    await db.query("UPDATE police_citations SET status='active' WHERE id=$1",[disorder.id]);
    expect((await act(pest,{kind:'appeal',citation:disorder.id,text:'Sadece selam veriyordum, rahatsız etmek istemedim.'})).status).toBe(200);
    await db.query("UPDATE police_citations SET appealed_at=appealed_at-interval '2 days' WHERE id=$1",[disorder.id]);
    const decided=(await view(pest)).citations.find((c:{id:number})=>c.id===disorder.id);
    expect(decided.status).toBe('upheld');
    expect(decided.decision).toContain('sunucu');
    await server.close();
  },60000);
});
