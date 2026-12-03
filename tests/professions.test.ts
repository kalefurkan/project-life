import {randomUUID} from 'node:crypto';
import {beforeAll,describe,expect,it,test} from 'vitest';
import {authorities,documentNames,equipment,gestures,professionClasses,professionGroups,professionRules,professions,props,skills,uniforms,workHours,lacking,dayPay} from '../packages/game-config/src/index';
import {portals,spawn,walkable,workRooms,workplaces,furniture} from '../packages/world-system/src/index';
import {findPath,initPhysics} from '../packages/game-engine/src/index';
import {createServer} from '../apps/game-server/src/server';
import {stepLook} from '../apps/game-client/src/work';
import type {WorkState,WorkZone} from '../packages/shared/src/index';
import {certify,grow,place,teach,testDb,type At} from './support';

const asked=`Market çalışanı|Kasiyer|Garson|Komi|Barista|Temizlik görevlisi|Kurye|Depo çalışanı|Otopark görevlisi|Resepsiyonist|Güvenlik görevlisi|Bahçıvan|Satış danışmanı|Otel çalışanı
Elektrikçi|Su tesisatçısı|Marangoz|Boyacı|Kaynakçı|Oto tamircisi|Lastikçi|Makine operatörü|Fabrika işçisi|Üretim teknisyeni|Klima teknisyeni|Mobilya ustası|Berber|Kuaför|Aşçı|Fırıncı|Terzi
İnşaat işçisi|Kalıp ustası|Demir ustası|Duvar ustası|Kepçe operatörü|Vinç operatörü|Beton mikseri operatörü|Kamyon şoförü|İş makinesi teknisyeni|Şantiye şefi|İnşaat mühendisi|Mimar|Müteahhit|İş güvenliği uzmanı
Muhasebeci|Yazılım geliştiricisi|Grafik tasarımcı|İnsan kaynakları uzmanı|Finans uzmanı|Bankacı|Avukat|Mühendis|Öğretmen|Doktor|Hemşire|Eczacı|Pazarlama uzmanı|Satış yöneticisi|Proje yöneticisi|İşletme yöneticisi|Genel müdür|CEO
Taksi şoförü|Otobüs şoförü|Kamyon şoförü|Kargo görevlisi|Lojistik uzmanı|Tren makinisti|Pilot|Liman çalışanı|Gemi kaptanı
Çiftçi|Hayvancılık işletmecisi|Balıkçı|Gıda üreticisi|Maden işçisi|Tarım mühendisi|Fabrika yöneticisi
Memur|Belediye çalışanı|Zabıta|Polis|Asker|İtfaiyeci|Hâkim|Savcı|Vergi memuru|Kamu yöneticisi|Kaymakam|Vali|Belediye başkanı|Milletvekili|Bakan|Devlet başkanı`.split('\n').map(line=>line.split('|'));
const all=Object.values(professions);

describe('professions',()=>{
  beforeAll(()=>initPhysics());
  it('has every asked profession in its group, in four classes',()=>{
    const groups=Object.keys(professionGroups);
    expect(groups).toHaveLength(asked.length);
    asked.forEach((names,i)=>expect(all.filter(p=>p.groups.includes(groups[i] as never)).map(p=>p.name).sort(),groups[i]).toEqual([...names].sort()));
    expect(Object.values(professionClasses)).toHaveLength(4);
    expect(new Set(all.map(p=>p.class)).size).toBe(4);
  });
  it('fills all eighteen fields with things that exist',()=>{
    for(const p of all) {
      const at=p.id;
      expect(professions[p.id],at).toBe(p);
      expect(p.minAge,at).toBeGreaterThanOrEqual(16);
      for(const group of [...p.education,...p.certificates]) for(const id of group) expect(id in documentNames,at+id).toBe(true);
      for(const id of [...Object.keys(p.skills),...Object.keys(p.weights)]) expect(id in skills,at+id).toBe(true);
      expect(Object.values(p.weights).reduce((a,b)=>a+b!,0),at).toBeCloseTo(1);
      expect(p.salary.min>0&&p.salary.min<=p.salary.start&&p.salary.start<=p.salary.max,at).toBe(true);
      expect(p.hours in workHours,at).toBe(true);
      expect(p.duties.length,at).toBeGreaterThanOrEqual(2);
      expect(p.uniform in uniforms,at).toBe(true);
      expect(p.equipment.length,at).toBeGreaterThan(0);
      for(const id of p.equipment) {expect(id in equipment,at+id).toBe(true);if(equipment[id].prop) expect(props).toContain(equipment[id].prop);}
      for(const duty of p.duties) for(const step of duty.steps) {
        const spot=workplaces[p.workplace]?.spots[step.spot];
        expect(spot,at+step.spot).toBeTruthy();expect(step.label,at).toBeTruthy();
        expect(gestures).toContain(stepLook(p,spot.kind).pose);
      }
      expect(p.career.length,at).toBe(4);
      p.career.slice(1).forEach((step,i)=>expect(step.minXp>p.career[i].minXp&&step.tasks>p.career[i].tasks,at).toBe(true));
      expect(p.retirement.age>=40&&p.retirement.tasks>0&&p.retirement.dailyMinor>=0,at).toBe(true);
      expect(p.authorities.length,at).toBeGreaterThan(0);
      for(const id of p.authorities) expect(id in authorities,at+id).toBe(true);
    }
  });
  it('never asks for experience in a circle and keeps pay inside its limits',()=>{
    const walk=(id:string,seen:string[]):void=>{
      expect(seen,id).not.toContain(id);
      for(const next of Object.keys(professions[id].experience)) {expect(next in professions,next).toBe(true);walk(next,[...seen,id]);}
    };
    for(const p of all) {
      walk(p.id,[]);
      for(const rank of [0,1,2,3]) for(const points of [1,10]) for(const motivation of [0,100]) {
        const pay=dayPay(p,rank,points,motivation);
        expect(pay>=p.salary.min&&pay<=p.salary.max,p.id).toBe(true);
      }
    }
  });
  it('lets a player reach every work place on foot',()=>{
    for(const [id,work] of Object.entries(workplaces)) for(const [key,spot] of Object.entries(work.spots)) {
      expect(walkable(work.zone,spot.stand),id+key).toBe(true);
      const from=work.zone==='district'?spawn:portals[work.zone].spawn;
      expect(Math.hypot(from.x-spot.stand.x,from.z-spot.stand.z)<.3||findPath(work.zone,from,spot.stand).length>0,id+key).toBe(true);
    }
    for(const zone of Object.keys(workRooms) as WorkZone[]) for(const spot of Object.values(workRooms[zone].spots)) expect(spot.kind in furniture).toBe(true);
  });
  it('takes a new profession as data only',()=>{
    const copy=structuredClone(professions.cleaner);
    professions.window_cleaner={...copy,id:'window_cleaner',name:'Cam silici'};
    expect(lacking(professions.window_cleaner,{age:16,documents:['basic'],level:{} as never,xp:{}} as never,s=>s)).toEqual([]);
    expect(dayPay(professions.window_cleaner,0,1,100)).toBe(copy.salary.start);
    delete professions.window_cleaner;
  });
});

const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;
const at=(zone:keyof typeof portals):At=>({zone,...portals[zone].spawn});
async function rig() {
  const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'};
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Work-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).json().character.id as string;
  await server.inject({method:'GET',url:'/api/life',headers});
  const act=async(body:object)=>{const r=await server.inject({method:'POST',url:'/api/work/action',headers,payload:body});return {status:r.statusCode,body:r.json() as WorkState&{code?:string}};};
  const ready=()=>testDb().query('UPDATE profession_duties SET ready_at=clock_timestamp() WHERE character_id=$1',[id]);
  const stand=(state:WorkState)=>{
    const p=professions[state.duty!.profession], work=workplaces[p.workplace], spot=work.spots[p.duties[state.duty!.task].steps[state.duty!.step].spot];
    return place(headers,{zone:work.zone as At['zone'],...spot.stand});
  };
  const finish=async()=>{
    let state=(await act({kind:'start_duty'})).body;
    expect(state.code).toBeUndefined();
    while(state.duty) {await ready();await stand(state);state=(await act({kind:'do_step',id:state.duty.id,step:state.duty.step})).body;expect(state.code).toBeUndefined();}
    return state;
  };
  return {server,headers,id,act,ready,stand,finish,get:async()=>(await server.inject({method:'GET',url:'/api/work',headers})).json() as WorkState,
    full:()=>testDb().query('UPDATE life_state SET fullness=100,hydration=100,energy=100,motivation=80,health=100 WHERE character_id=$1',[id])};
}
const street={zone:'district' as const,x:-5,z:-3};

run('a job is applied for in person, its duties go step by step and the pay is a ledger transfer',async()=>{
  const r=await rig();
  try {
    expect((await r.server.inject({method:'GET',url:'/api/work'})).statusCode).toBe(401);
    expect((await r.get()).statuses).toEqual(['unemployed']);
    expect((await r.act({kind:'apply',profession:'cleaner'})).body.code).toBe('WRONG_PLACE');
    await place(r.headers,at('jobs'));
    expect((await r.act({kind:'apply',profession:'wizard'})).status).toBe(400);
    const doctor=all.find(p=>p.name==='Doktor')!, mayor=all.find(p=>p.name==='Belediye başkanı')!, governor=all.find(p=>p.name==='Vali')!;
    expect((await r.act({kind:'apply',profession:doctor.id})).body.code).toBe('TOO_YOUNG');
    await grow(r.headers,14);
    expect((await r.act({kind:'apply',profession:doctor.id})).body.code).toBe('JOB_NEEDS');
    expect((await r.act({kind:'apply',profession:mayor.id})).body.code).toBe('ELECTION_REQUIRED');
    expect((await r.act({kind:'apply',profession:governor.id})).body.code).toBe('APPOINTMENT_REQUIRED');
    const hired=await r.act({kind:'apply',profession:'cleaner'});
    expect(hired.body.employment?.profession).toBe('cleaner');
    expect(hired.body.statuses).toEqual(['employee']);
    expect((await r.act({kind:'apply',profession:'parking'})).body.code).toBe('JOB_EXISTS');
    expect((await r.act({kind:'start_duty'})).body.code).toBe('WRONG_PLACE');
    await place(r.headers,street);
    await r.full();
    const open=(await r.act({kind:'start_duty'})).body, duty=open.duty!;
    expect(open.payMinor).toBeGreaterThanOrEqual(professions.cleaner.salary.min);
    expect((await r.act({kind:'do_step',id:duty.id,step:1})).body.code).toBe('DUTY_ORDER');
    expect((await r.act({kind:'do_step',id:duty.id,step:0})).body.code).toBe('DUTY_EARLY');
    await r.ready();
    await place(r.headers,{zone:'district',x:-4,z:1});
    expect((await r.act({kind:'do_step',id:duty.id,step:0})).body.code).toBe('WRONG_PLACE');
    expect((await r.act({kind:'resign'})).body.code).toBe('DUTY_ACTIVE');
    await r.stand(open);
    let state=(await r.act({kind:'do_step',id:duty.id,step:0})).body;
    expect(state.duty?.step).toBe(1);
    expect((await r.act({kind:'do_step',id:duty.id,step:0})).body.duty?.step).toBe(1);
    while(state.duty) {await r.ready();await r.stand(state);state=(await r.act({kind:'do_step',id:state.duty.id,step:state.duty.step})).body;}
    expect(state.progress.cleaner.tasks).toBe(1);
    expect(state.today).toBe(1);
    const again=await r.act({kind:'do_step',id:duty.id,step:2});
    expect(again.status).toBe(200);
    const paid=(await testDb().query("SELECT amount_minor AS a FROM ledger_transfers WHERE reason='profession_work' AND debit_account=$1",['wallet:'+r.id])).rows;
    expect(paid).toHaveLength(1);
    expect(Number(paid[0].a)).toBe(Math.round(state.payMinor/professionRules.dutiesPerDay));
    const next=(await r.act({kind:'start_duty'})).body;
    expect((await r.act({kind:'cancel_duty',id:next.duty!.id})).body.duty).toBeNull();
    expect((await r.act({kind:'resign'})).body.employment).toBeNull();
    expect((await r.act({kind:'start_duty'})).body.code).toBe('JOB_MISSING');
  } finally {await r.server.close();}
});
run('a day has eight duties, promotion is earned at work and the post shapes retirement',async()=>{
  const r=await rig();
  try {
    await place(r.headers,at('jobs'));await r.act({kind:'apply',profession:'cleaner'});await place(r.headers,street);
    for(let i=0;i<professionRules.dutiesPerDay;i++) {await r.full();await place(r.headers,street);await r.finish();}
    await r.full();
    expect((await r.act({kind:'start_duty'})).body.code).toBe('DUTY_DAY_FULL');
    const start=(await r.get()).payMinor;
    await testDb().query('UPDATE profession_progress SET xp=0 WHERE character_id=$1',[r.id]);
    expect((await r.act({kind:'promote'})).body.code).toBe('PROMOTION_UNQUALIFIED');
    await testDb().query('UPDATE profession_progress SET xp=400,tasks=40 WHERE character_id=$1',[r.id]);
    await teach(r.headers,Object.fromEntries(Object.keys(professions.cleaner.weights).map(id=>[id,5000])));
    for(const rank of [1,2,3]) expect((await r.act({kind:'promote'})).body.progress.cleaner.rank).toBe(rank);
    expect((await r.act({kind:'promote'})).body.code).toBe('PROMOTION_TOP');
    expect((await r.get()).payMinor).toBeGreaterThan(start);
    await testDb().query('UPDATE profession_duties SET day=day-1 WHERE character_id=$1',[r.id]);
    await testDb().query('UPDATE life_state SET energy=1 WHERE character_id=$1',[r.id]);
    expect((await r.act({kind:'start_duty'})).status).toBe(409);
    await r.full();
    const open=(await r.act({kind:'start_duty'})).body;
    expect(open.duty).toBeTruthy();
    const trade=await r.server.inject({method:'POST',url:'/api/life/action',headers:r.headers,payload:{requestId:randomUUID(),kind:'start_shift'}});
    expect(trade.statusCode).toBeGreaterThanOrEqual(400);
  } finally {await r.server.close();}
});
run('papers, skills and experience open a qualified post',async()=>{
  const r=await rig();
  try {
    const p=all.find(item=>item.name==='Doktor')!;
    await grow(r.headers,24);
    await place(r.headers,at('jobs'));
    expect((await r.get()).lacking[p.id].length).toBeGreaterThan(0);
    await certify(r.headers,...[...p.education,...p.certificates].map(group=>group[0]));
    await teach(r.headers,Object.fromEntries(Object.keys(p.skills).map(id=>[id,5000])));
    for(const id of Object.keys(p.experience)) await testDb().query('INSERT INTO profession_progress(character_id,profession,xp,tasks) VALUES ($1,$2,5000,400)',[r.id,id]);
    expect((await r.get()).lacking[p.id]).toBeUndefined();
    expect((await r.act({kind:'apply',profession:p.id})).body.employment?.profession).toBe(p.id);
  } finally {await r.server.close();}
});
