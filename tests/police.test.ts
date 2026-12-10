import {randomUUID} from 'node:crypto';
import {describe,expect,test} from 'vitest';
import {policeRules} from '../packages/game-config/src/index';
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
});
