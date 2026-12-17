import {randomUUID} from 'node:crypto';
import {beforeAll,describe,expect,it,test} from 'vitest';
import {branchesOf,careerCriteria,performanceOf,ratingOf,miniNames,miniOf,shiftOf,shiftsOf,shiftRules,employerOf,type Mini,authorities,documentNames,equipment,gestures,professionClasses,professionGroups,professionRules,professions,props,skills,uniforms,workHours,lacking,dayPay} from '../packages/game-config/src/index';
import {arrivalOf,isOutdoor,spotOf,portals,spawn,walkable,workRooms,workplaces,furniture} from '../packages/world-system/src/index';
import {findPath,initPhysics} from '../packages/game-engine/src/index';
import {createServer} from '../apps/game-server/src/server';
import {makeMini,solves} from '../apps/game-server/src/minis';
import {hasAuthority,passiveWork} from '../apps/game-server/src/professions';
import {passiveWork as passiveWork_,onTrack,tracksOpen} from '../packages/game-config/src/index';
import {stepLook} from '../apps/game-client/src/work';
import type {WorkState,WorkZone} from '../packages/shared/src/index';
import {certify,grow,place,teach,testDb,unlock,type At} from './support';
import {hoodsForWork} from '../apps/game-server/src/hoods';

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
        const spot=spotOf(p.workplace,step.spot).spot;
        expect(spot,at+step.spot).toBeTruthy();expect(step.label,at).toBeTruthy();
        expect(gestures).toContain(stepLook(p,spot.kind).pose);
      }
      expect(p.career.length,at).toBeGreaterThanOrEqual(p.entry==='open'?6:4);expect(new Set(p.career.map(step=>step.name)).size,at).toBe(p.career.length);
      for(const step of p.career) for(const group of step.documents) for(const id of group) expect(id in documentNames,at+id).toBe(true);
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
      const zone=spot.zone??work.zone;
      expect(walkable(zone,spot.stand),id+key).toBe(true);
      const from=isOutdoor(zone)?arrivalOf(zone):portals[zone].spawn;
      expect(Math.hypot(from.x-spot.stand.x,from.z-spot.stand.z)<.3||findPath(zone,from,spot.stand).length>0,id+key).toBe(true);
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
    const p=professions[state.duty!.profession], {zone,spot}=spotOf(p.workplace,p.duties[state.duty!.task].steps[state.duty!.step].spot);
    return place(headers,{zone:zone as At['zone'],...spot.stand});
  };
  const db=testDb();
  /** Opens the mini task of the current step as a person would, with time to think. */
  const think=async(state:WorkState)=>{
    const d=state.duty!, p=professions[d.profession];
    if(!miniOf(p,d.task,d.step,key=>spotOf(p.workplace,key).spot.kind)) return undefined;
    await act({kind:'open_mini',id:d.id});
    await db.query("UPDATE profession_duties SET mini_at=clock_timestamp()-($2::float8*interval '1 second') WHERE id=$1",[d.id,4+Math.random()*9]);
    return key(d.id);
  };
  const key=async(duty:string)=>{
    const mini=(await db.query('SELECT mini FROM profession_duties WHERE id=$1',[duty])).rows[0].mini as {view:{type:string;notes:number[]};answer:number[]};
    if(mini.view.type!=='cash') return mini.answer;
    let left=mini.answer[0];const list:number[]=[];
    for(const note of mini.view.notes) while(left>=note) {list.push(note);left-=note;}
    return list;
  };
  const step=async(state:WorkState)=>{
    await ready();await stand(state);
    const answer=await think(state);
    return (await act({kind:'do_step',id:state.duty!.id,step:state.duty!.step,...answer?{answer}:{}})).body;
  };
  /** Time passes inside the open shift. */
  const pass=(hours:number)=>db.query("UPDATE work_shifts SET start_day=start_day-$2::float8/24,mark_day=mark_day-$2::float8/24,end_day=end_day WHERE character_id=$1 AND ended_at IS NULL",[id,hours]);
  const clockIn=async()=>{
    const state=await act({kind:'start_shift'});
    if(state.body.code!=='OFF_HOURS') return state.body;
    await db.query(`INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) SELECT $1,id,floor(game_days_now())::bigint,floor(game_years_now())::bigint,game_days_now(),game_days_now()+8.0/24,game_days_now()
      FROM profession_employments WHERE character_id=$1 AND ended_at IS NULL`,[id]);
    return (await act({kind:'promote'}),(await server.inject({method:'GET',url:'/api/work',headers})).json()) as WorkState;
  };
  const finish=async()=>{
    let state=(await act({kind:'start_duty'})).body;
    expect(state.code).toBeUndefined();
    while(state.duty) {state=await step(state);expect(state.code).toBeUndefined();}
    return state;
  };
  return {server,headers,id,act,ready,stand,step,think,key,pass,clockIn,finish,get:async()=>(await server.inject({method:'GET',url:'/api/work',headers})).json() as WorkState,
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
    const hour=(await r.get()).hour, shift=shiftsOf(professions.cleaner).find(item=>hour>=item.from&&hour<item.to)!.id;
    expect((await r.act({kind:'apply',profession:'cleaner',shift:'noon'})).body.code).toBe('SHIFT_UNKNOWN');
    const hired=await r.act({kind:'apply',profession:'cleaner',shift});
    expect(hired.body.contract).toMatchObject({employee:'Ece Yıldız',position:'Temizlik görevlisi adayı',salaryMinor:15000,shiftHours:8,shift,bonusPercent:10,leaveDays:2,leaveUsed:0,status:'active'});
    expect(hired.body.contract!.employer).toContain('Mahalle');expect(Date.parse(hired.body.contract!.hiredAt)).toBeGreaterThan(0);
    expect(hired.body.employment?.profession).toBe('cleaner');
    expect(hired.body.statuses).toEqual(['employee']);
    expect((await r.act({kind:'apply',profession:'parking'})).body.code).toBe('JOB_EXISTS');
    expect((await r.act({kind:'start_duty'})).body.code).toBe('SHIFT_CLOSED');
    await place(r.headers,street);
    await r.full();
    const on=await r.clockIn();
    expect(on.shift).toMatchObject({worked:0,duties:0});
    const open=(await r.act({kind:'start_duty'})).body, duty=open.duty!;
    expect(open.payMinor).toBeGreaterThanOrEqual(professions.cleaner.salary.min);
    expect((await r.act({kind:'do_step',id:duty.id,step:1})).body.code).toBe('DUTY_ORDER');
    expect((await r.act({kind:'do_step',id:duty.id,step:0})).body.code).toBe('DUTY_EARLY');
    await r.ready();
    await place(r.headers,{zone:'district',x:-4,z:1});
    expect((await r.act({kind:'do_step',id:duty.id,step:0})).body.code).toBe('WRONG_PLACE');
    expect((await r.act({kind:'resign'})).body.code).toBe('DUTY_ACTIVE');
    let state=await r.step(open);
    expect(state.duty?.step).toBe(1);
    expect((await r.act({kind:'do_step',id:duty.id,step:0})).body.duty?.step).toBe(1);
    await r.pass(1);
    while(state.duty) state=await r.step(state);
    expect(state.progress.cleaner.tasks).toBe(1);
    expect(state.today).toBe(1);
    expect((await r.act({kind:'do_step',id:duty.id,step:2})).status).toBe(200);
    const paid=async()=>(await testDb().query("SELECT amount_minor AS a FROM ledger_transfers WHERE reason='profession_work' AND debit_account=$1",['wallet:'+r.id])).rows;
    // A duty pays nothing by itself; the shift does.
    expect(await paid()).toHaveLength(0);
    expect((await r.act({kind:'start_duty'})).body.code).toBe('DUTY_PAUSE');
    await r.pass(1);
    const next=(await r.act({kind:'start_duty'})).body;
    expect((await r.act({kind:'cancel_duty',id:next.duty!.id})).body.duty).toBeNull();
    const left=(await r.act({kind:'resign'})).body;
    expect(left.employment).toBeNull();
    const rows=await paid();
    expect(rows).toHaveLength(1);
    expect(Number(rows[0].a)).toBe(left.receipt!.payMinor);
    expect(left.receipt!.payMinor).toBeCloseTo(15000*left.receipt!.hours/8,-1);
    expect(left.receipt!.hours).toBeLessThan(2.2);
    expect((await r.act({kind:'start_duty'})).body.code).toBe('JOB_MISSING');
  } finally {await r.server.close();}
});
run('a day has eight duties, promotion is earned at work and the post shapes retirement',async()=>{
  const r=await rig();
  try {
    await place(r.headers,at('jobs'));await r.act({kind:'apply',profession:'cleaner'});await place(r.headers,street);
    await r.full();await r.clockIn();
    for(let i=0;i<professionRules.dutiesPerDay;i++) {await r.full();await r.pass(1);await place(r.headers,street);await r.finish();}
    await r.full();
    expect((await r.act({kind:'start_duty'})).body.code).toBe('DUTY_DAY_FULL');
    const start=(await r.get()).payMinor;
    await testDb().query('UPDATE profession_progress SET xp=0 WHERE character_id=$1',[r.id]);
    await testDb().query('UPDATE profession_progress SET xp=400,tasks=40 WHERE character_id=$1',[r.id]);
    await teach(r.headers,Object.fromEntries(Object.keys(professions.cleaner.weights).map(id=>[id,5000])));
    // The first titles come by themselves, but not in the middle of a shift.
    expect((await r.act({kind:'promote'})).body.code).toBe('PROMOTION_AUTO');
    const before=(await r.get()).shift!;
    expect(before.worked).toBeGreaterThan(7.4);
    await r.full();
    const done=(await r.act({kind:'end_shift'})).body;
    expect(done.receipt!.hours).toBeLessThanOrEqual(8);
    expect(done.receipt!.bonusMinor).toBe(Math.round(done.receipt!.payMinor*.1));
    expect((await r.act({kind:'start_shift'})).body.code).toBe('SHIFT_DONE');
    const rise=await r.get();
    expect(rise.progress.cleaner.rank).toBe(1);expect(rise.payMinor).toBeGreaterThan(start);
    expect(rise.career).toMatchObject({rank:1,mode:'auto',performance:100,rating:5,shifts:1,last:{status:'approved',mode:'auto'}});
    expect(rise.career!.criteria.filter(item=>!item.ok).map(item=>item.key)).toEqual(['performance']);
    // Two more good shifts: the second title by itself, then the chief's post, which the employer gives.
    const copy=(n:number)=>testDb().query(`INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day,worked_hours,duties,ended_at,end_reason)
      SELECT character_id,employment_id,n,year,start_day,end_day,mark_day,8,6,clock_timestamp(),'done' FROM (SELECT * FROM work_shifts WHERE character_id=$1 ORDER BY ended_at DESC LIMIT 1) s,generate_series(1,$2::int) n`,[r.id,n]);
    await copy(2);
    expect((await r.get()).progress.cleaner.rank).toBe(2);
    await place(r.headers,at('jobs'));expect((await r.act({kind:'promote'})).body.code).toBe('WRONG_PLACE');await place(r.headers,street);
    await testDb().query('UPDATE profession_progress SET tasks=0 WHERE character_id=$1',[r.id]);
    expect((await r.act({kind:'promote'})).body.code).toBe('PROMOTION_UNQUALIFIED');
    await testDb().query('UPDATE profession_progress SET tasks=40 WHERE character_id=$1',[r.id]);
    const others="UPDATE profession_progress SET rank=0 WHERE profession='cleaner' AND rank>2";
    await testDb().query(others);
    const asked=(await r.act({kind:'promote'})).body;
    expect(asked.career!.pending!.name).toBe(professions.cleaner.career[3].name);expect(asked.progress.cleaner.rank).toBe(2);
    expect((await r.act({kind:'promote'})).body.code).toBe('PROMOTION_PENDING');
    expect((await r.act({kind:'withdraw_promotion'})).body.career!.pending).toBeNull();
    const due=()=>testDb().query('UPDATE profession_promotions SET answer_day=game_days_now() WHERE character_id=$1',[r.id]);
    // Bad work in the meantime is a refusal with its reason.
    await r.act({kind:'promote'});await testDb().query('UPDATE work_shifts SET flags=9 WHERE character_id=$1',[r.id]);await due();
    expect((await r.get()).career!.last).toMatchObject({status:'refused',reason:'Çalışma performansı'});
    await testDb().query('UPDATE work_shifts SET flags=0 WHERE character_id=$1',[r.id]);
    await r.act({kind:'promote'});await due();
    const chief=await r.get();
    expect(chief.progress.cleaner.rank).toBe(3);expect(chief.career!.last).toMatchObject({status:'approved',mode:'employer'});
    await testDb().query('DELETE FROM work_shifts WHERE character_id=$1 AND day<100',[r.id]);
    await testDb().query('UPDATE profession_duties SET day=day-1 WHERE character_id=$1',[r.id]);await testDb().query('UPDATE work_shifts SET day=day-1 WHERE character_id=$1',[r.id]);
    await testDb().query('UPDATE life_state SET energy=1 WHERE character_id=$1',[r.id]);
    expect((await r.act({kind:'start_duty'})).status).toBe(409);
    await r.full();await r.clockIn();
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

describe('shifts and mini tasks',()=>{
  it('gives every profession shifts of eight hours inside its working hours and an employer',()=>{
    for(const p of all) {
      for(const shift of shiftsOf(p)) {expect(shift.to-shift.from).toBe(shiftRules.hours);expect(shift.from>=workHours[p.hours].from&&shift.to<=workHours[p.hours].to,p.id).toBe(true);}
      expect(shiftOf(p,'x')).toEqual(shiftsOf(p)[0]);
      expect(employerOf(p,'Yer').length).toBeGreaterThan(3);
      // Every duty of every profession has a mini task.
      p.duties.forEach((duty,task)=>expect(duty.steps.some((_,i)=>miniOf(p,task,i,key=>spotOf(p.workplace,key).spot.kind)),p.id+task).toBe(true));
    }
  });
  it('has the mini tasks named for the six example professions',()=>{
    const of=(id:string)=>professions[id].duties.flatMap(duty=>duty.steps.map(step=>step.mini));
    expect(of('barber')).toEqual(expect.arrayContaining(['greet','hair','cut','cash']));
    expect(of('market')).toEqual(expect.arrayContaining(['sort','stock','cash','count']));
    expect(of('courier')).toEqual(expect.arrayContaining(['map']));
    expect(of('construction')).toEqual(expect.arrayContaining(['wall','project','path']));
    expect(of('developer')).toEqual(expect.arrayContaining(['logic','bug','project']));
    expect(of('police')).toEqual(expect.arrayContaining(['incident','report','traffic','map']));
  });
  it('makes solvable tasks and refuses wrong answers',()=>{
    for(const kind of Object.keys(miniNames) as Mini[]) for(let i=0;i<60;i++) {
      const task=makeMini(kind);
      if(task.view.type==='cash') {
        expect(task.answer[0]).toBeGreaterThan(0);
        expect(solves(task,Array(task.answer[0]).fill(1))).toBe(true);expect(solves(task,[1])&&task.answer[0]!==1).toBe(false);expect(solves(task,[task.answer[0]])).toBe(task.view.notes.includes(task.answer[0]));
        continue;
      }
      expect(solves(task,task.answer),kind).toBe(true);
      expect(solves(task,[]),kind).toBe(false);
      expect(solves(task,task.answer.map(v=>v+1)),kind).toBe(false);
      if(task.view.type==='pick') task.view.rounds.forEach((round,n)=>{expect(task.answer[n]).toBeGreaterThanOrEqual(0);expect(round.options.length).toBeGreaterThanOrEqual(3);if(!round.code) expect(new Set(round.options).size).toBe(round.options.length);});
    }
  });
});
run('standing idle earns nothing more, and the shift closes by itself',async()=>{
  const r=await rig();
  try {
    await place(r.headers,at('jobs'));await r.act({kind:'apply',profession:'cleaner'});await place(r.headers,street);await r.full();await r.clockIn();
    await r.pass(1);await r.finish();
    // Six hours away: only the window after the last duty counts.
    await testDb().query('UPDATE work_shifts SET start_day=start_day-.3,mark_day=mark_day-.3,end_day=game_days_now() WHERE character_id=$1',[r.id]);
    const state=await r.get();
    expect(state.shift).toBeNull();
    expect(state.receipt!.reason).toBe('done');
    expect(state.receipt!.hours).toBeGreaterThan(2.9);expect(state.receipt!.hours).toBeLessThan(3.2);
    expect(state.receipt!.bonusMinor).toBe(0);
    await r.get();
    expect((await testDb().query("SELECT 1 FROM ledger_transfers WHERE reason='profession_work' AND debit_account=$1",['wallet:'+r.id])).rows).toHaveLength(1);
    // A shift without a single duty pays nothing.
    await testDb().query('UPDATE work_shifts SET day=day-1 WHERE character_id=$1',[r.id]);
    await r.full();await r.clockIn();
    await testDb().query('UPDATE work_shifts SET start_day=start_day-.4,mark_day=mark_day-.4,end_day=game_days_now() WHERE character_id=$1 AND ended_at IS NULL',[r.id]);
    expect((await r.get()).receipt).toMatchObject({hours:0,payMinor:0});
  } finally {await r.server.close();}
});
run('mini answers are checked on the server; wrong, instant and machine-like answers do not pay',async()=>{
  const r=await rig();
  try {
    await place(r.headers,at('jobs'));await r.act({kind:'apply',profession:'cleaner'});await place(r.headers,street);await r.full();await r.clockIn();
    const reach=async()=>{
      let state=(await r.act({kind:'start_duty'})).body;
      expect(state.code).toBeUndefined();
      const p=professions.cleaner;
      while(!miniOf(p,state.duty!.task,state.duty!.step,key=>spotOf(p.workplace,key).spot.kind)) state=await r.step(state);
      await r.ready();await r.stand(state);
      return state.duty!;
    };
    let duty=await reach();
    expect((await r.act({kind:'do_step',id:duty.id,step:duty.step,answer:[0]})).body.code).toBe('MINI_MISSING');
    const opened=(await r.act({kind:'open_mini',id:duty.id})).body;
    expect(opened.duty!.mini!.title).toBeTruthy();
    expect(JSON.stringify(opened)).not.toContain('"answer"');
    // The right answer, but faster than anyone can read: refused and noted.
    expect((await r.act({kind:'do_step',id:duty.id,step:duty.step,answer:await r.key(duty.id)})).body.shift!.flags).toBe(1);
    const slow=()=>testDb().query("UPDATE profession_duties SET mini_at=clock_timestamp()-interval '8 seconds' WHERE id=$1",[duty.id]);
    await slow();expect((await r.act({kind:'do_step',id:duty.id,step:duty.step,answer:[999]})).body.duty!.tries).toBe(2);
    await slow();
    const failed=(await r.act({kind:'do_step',id:duty.id,step:duty.step,answer:[999]})).body;
    expect(failed.duty).toBeNull();expect(failed.shift).toMatchObject({duties:0,failed:1});expect(failed.lastDuty!.passed).toBe(false);
    await r.pass(1);await r.full();
    duty=await reach();
    for(let i=0;i<2;i++) {await r.act({kind:'open_mini',id:duty.id});await r.act({kind:'do_step',id:duty.id,step:duty.step,answer:await r.key(duty.id)});}
    const closed=await r.get();
    expect(closed.shift).toBeNull();
    expect(closed.receipt).toMatchObject({reason:'review',payMinor:0});
    expect((await testDb().query('SELECT kind FROM work_flags WHERE character_id=$1',[r.id])).rows.map(row=>row.kind).sort()).toEqual(['too_fast','too_fast','too_fast','wrong_answers']);
  } finally {await r.server.close();}
});
run('paid leave opens after three shifts and is used up; promotions renew the contract',async()=>{
  const r=await rig();
  try {
    await place(r.headers,at('jobs'));await r.act({kind:'apply',profession:'cleaner'});await place(r.headers,street);
    expect((await r.act({kind:'take_leave'})).body.code).toBe('LEAVE_NOT_READY');
    await testDb().query(`INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day,worked_hours,ended_at,end_reason)
      SELECT $1,id,d,floor(game_years_now())::bigint,d,d,d,8,clock_timestamp(),'done' FROM profession_employments,generate_series(1,3) d WHERE character_id=$1`,[r.id]);
    const leave=(await r.act({kind:'take_leave'})).body;
    expect(leave.contract).toMatchObject({leaveUsed:1,status:'on_leave'});
    expect((await r.act({kind:'start_shift'})).body.code).toBe('SHIFT_DONE');
    expect((await r.act({kind:'take_leave'})).body.code).toBe('LEAVE_NOT_READY');
    expect((await testDb().query("SELECT amount_minor AS a FROM ledger_transfers WHERE reason='paid_leave' AND debit_account=$1",['wallet:'+r.id])).rows.map(row=>Number(row.a))).toEqual([15000]);
    expect((await r.act({kind:'set_shift',shift:'evening'})).body.contract!.shift).toBe('evening');
    await testDb().query('UPDATE profession_progress SET xp=400,tasks=40 WHERE character_id=$1',[r.id]);
    await teach(r.headers,Object.fromEntries(Object.keys(professions.cleaner.weights).map(id=>[id,5000])));
    expect((await r.get()).contract!.salaryMinor).toBeGreaterThan(15000);
  } finally {await r.server.close();}
});
run('only managers see and change the game time, and every change is kept',async()=>{
  const r=await rig();
  try {
    const get=()=>r.server.inject({method:'GET',url:'/api/admin/calendar',headers:r.headers});
    const set=(body:object)=>r.server.inject({method:'POST',url:'/api/admin/calendar',headers:r.headers,payload:body});
    expect((await get()).statusCode).toBe(404);expect((await set({minutesPerDay:120,paused:false})).statusCode).toBe(404);
    await testDb().query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[r.id]);
    const now=(await get()).json();
    expect((await set({minutesPerDay:5,paused:false})).statusCode).toBe(400);
    // The same value again: other test files share this clock.
    expect((await set({minutesPerDay:now.minutesPerDay,paused:now.paused})).json().minutesPerDay).toBe(now.minutesPerDay);
    expect((await testDb().query("SELECT 1 FROM admin_audit WHERE event='calendar' AND user_id=(SELECT user_id FROM characters WHERE id=$1)",[r.id])).rows).toHaveLength(1);
  } finally {await r.server.close();}
});

describe('career trees',()=>{
  it('has the asked barber path and a way to the top in every profession',()=>{
    expect(professions.barber.career.map(step=>step.name)).toEqual(['Çırak','Kalfa','Berber','Usta Berber','Salon Yöneticisi','Salon Sahibi','Zincir İşletme Sahibi']);
    expect(professions.barber.career.map(step=>step.mode)).toEqual(['auto','auto','auto','auto','employer','owner','owner']);
    for(const p of all) for(const [i,step] of p.career.entries()) expect(step.performance>=(p.career[i-1]?.performance??0)&&step.rating<=5&&step.competence<10,p.id).toBe(true);
    expect(all.some(p=>branchesOf(p.id).length>0)).toBe(true);
  });
  it('judges the seven criteria one by one, and a business for owners',()=>{
    const p=professions.barber, good={xp:9999,tasks:999,competence:9,performance:100,rating:5,shifts:99,seatsTaken:0,workers:0,documents:Object.keys(documentNames),level:()=>10,xpOf:{},company:{sector:'services',limited:true,staff:4}};
    const fails=(rank:number,change:object)=>careerCriteria(p,rank,{...good,...change},String).filter(item=>!item.ok).map(item=>item.key);
    for(let rank=0;rank<6;rank++) {expect(careerCriteria(p,rank,good,String)).toHaveLength(7);expect(fails(rank,{})).toEqual([]);}
    expect(careerCriteria(p,6,good,String)).toEqual([]);
    for(const [change,key] of [[{xp:1},'experience'],[{tasks:1},'tasks'],[{competence:1},'skill'],[{documents:['basic']},'education'],[{performance:1},'performance'],[{rating:1},'rating'],[{seatsTaken:5},'position']] as const) expect(fails(3,change)).toEqual([key]);
    expect(fails(3,{seatsTaken:5,workers:21})).toEqual([]);expect(fails(4,{company:null})).toEqual(['position']);expect(fails(4,{company:{sector:'retail',limited:true,staff:9}})).toEqual(['position']);
    expect(fails(4,{company:{sector:'services',limited:false,staff:0}})).toEqual([]);expect(fails(5,{company:{sector:'services',limited:false,staff:9}})).toEqual(['position']);
    expect(performanceOf([])).toBe(0);expect(ratingOf([])).toBe(0);
    expect(ratingOf([{worked:1,duties:0,failed:3,flags:3,reason:'review'}])).toBe(1);
    expect(performanceOf([{worked:8,duties:3,failed:3,flags:0,reason:'done'}])).toBe(70);
  });
});
run('a shop owner becomes salon owner, and a chain owner with a limited company of four',async()=>{
  const r=await rig(), db=testDb();
  try {
    await grow(r.headers,14);await place(r.headers,at('jobs'));
    const p=professions.barber;
    await certify(r.headers,'management',...[...p.education,...p.certificates].map(group=>group[0]));await teach(r.headers,Object.fromEntries([...Object.keys(p.weights),...Object.keys(p.skills)].map(id=>[id,5000])));
    expect((await r.act({kind:'apply',profession:'barber'})).body.employment?.profession).toBe('barber');
    await db.query('UPDATE profession_progress SET xp=5000,tasks=500,rank=4 WHERE character_id=$1',[r.id]);
    await db.query(`INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day,worked_hours,duties,ended_at,end_reason) SELECT $1,id,n,1,1,1,1,8,6,clock_timestamp(),'done' FROM profession_employments,generate_series(1,9) n WHERE character_id=$1 AND ended_at IS NULL`,[r.id]);
    let state=await r.get();
    expect(state.progress.barber.rank).toBe(4);expect(state.career!.criteria.filter(item=>!item.ok).map(item=>item.key)).toEqual(['position']);
    const account='company:'+randomUUID();
    await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
    await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id) VALUES ($1,$2,'sole','services',$3)",[r.id,'Salon '+randomUUID().slice(0,8),account]);
    state=await r.get();
    expect(state.progress.barber.rank).toBe(5);expect(state.contract!.position).toBe('Salon Sahibi');
    expect(state.payMinor).toBeGreaterThan(p.salary.max);
    expect(state.career).toMatchObject({mode:'owner'});
  } finally {await r.server.close();}
},40000);

describe('§25 police ranks',()=>{
  it('has the eight titles of the plan and opens powers by rank',()=>{
    const p=professions.police;
    expect(p.career.map(step=>step.name)).toEqual(['Polis öğrencisi','Polis memuru','Kıdemli polis','Komiser yardımcısı','Komiser','Başkomiser','Emniyet amiri','Emniyet müdürü']);
    expect(p.authorityRanks).toEqual({inspect:1,fine:1,arrest:2,review:3,assign:4});
    for(const [id,rank] of Object.entries(p.authorityRanks)) {expect(p.authorities).toContain(id);expect(p.career[rank]).toBeDefined();}
    for(const q of Object.values(professions)) for(const step of q.career) expect(step.minXp,q.id+' '+step.name).toBeTypeOf('number');
  });
});

describe('§26 military ladders',()=>{
  it('has three ladders in one profession, the officer one ending at colonel',()=>{
    const p=professions.soldier, t=p.tracks!;
    expect(t.officer!.career.map(step=>step.name)).toEqual(['Askerî öğrenci','Teğmen','Üsteğmen','Yüzbaşı','Binbaşı','Yarbay','Albay']);
    expect(t.nco!.career[0].name).toBe('Astsubay adayı');
    expect(t.enlisted!.career.map(step=>step.name)).toEqual(['Er','Onbaşı','Çavuş','Uzman çavuş']);
    expect(tracksOpen(p,[])).toEqual(['enlisted']);
    expect(tracksOpen(p,['high_school'])).toEqual(['nco','enlisted']);
    expect(tracksOpen(p,['military','high_school'])).toEqual(['officer','nco','enlisted']);
    expect(onTrack(p,'enlisted').salary.start).toBeLessThan(onTrack(p,'nco').salary.start);
    expect(onTrack(p,'nco').salary.start).toBeLessThan(onTrack(p,'officer').salary.start);
    expect(onTrack(p,'enlisted').authorities).toEqual(['defence']);
    expect(onTrack(professions.police,null)).toBe(professions.police);
  });
  run('a soldier starts on the ladder the documents open and moves up only with new documents',async()=>{
    const r=await rig();
    try {
      const p=professions.soldier;
      await grow(r.headers,24);
      await teach(r.headers,Object.fromEntries(Object.keys(p.skills).map(id=>[id,5000])));
      await unlock(r.headers,...hoodsForWork(p));
      await place(r.headers,at('jobs'));
      const hired=await r.act({kind:'apply',profession:'soldier'});
      expect(hired.body.employment?.profession,hired.body.code).toBe('soldier');
      expect(hired.body.progress.soldier.track).toBe('enlisted');
      expect(hired.body.contract?.position).toBe('Er');
      expect(hired.body.tracksOpen).toEqual(['enlisted']);
      expect(await hasAuthority(testDb() as never,r.id,'defence')).toBe(false);
      expect((await r.act({kind:'switch_track',track:'nco'})).body.code).toBe('TRACK_LOCKED');
      await certify(r.headers,'high_school');
      const nco=await r.act({kind:'switch_track',track:'nco'});
      expect(nco.body.progress.soldier).toMatchObject({track:'nco',rank:0});
      expect(nco.body.contract?.position).toBe('Astsubay adayı');
      expect((await r.act({kind:'switch_track',track:'enlisted'})).body.code).toBe('TRACK_LOWER');
      await testDb().query("UPDATE profession_progress SET rank=3 WHERE character_id=$1 AND profession='soldier'",[r.id]);
      expect(await hasAuthority(testDb() as never,r.id,'review')).toBe(true);
      expect(await hasAuthority(testDb() as never,r.id,'assign')).toBe(false);
      await certify(r.headers,'military');
      expect((await r.act({kind:'switch_track',track:'officer'})).body.progress.soldier).toMatchObject({track:'officer',rank:0});
      expect(await hasAuthority(testDb() as never,r.id,'defence')).toBe(false);
      await testDb().query("UPDATE profession_progress SET rank=3 WHERE character_id=$1 AND profession='soldier'",[r.id]);
      expect(await hasAuthority(testDb() as never,r.id,'assign')).toBe(true);
      expect((await r.get()).contract?.position).toBe('Yüzbaşı');
    } finally {await r.server.close();}
  });

  it('passive work: an open shift earns a quarter of its pay for the time online at the workplace, never away from it',async()=>{
    const r=await rig();
    try {
      await place(r.headers,at('jobs'));await grow(r.headers,14);
      const hour=(await r.get()).hour, shift=shiftsOf(professions.cleaner).find(item=>hour>=item.from&&hour<item.to)!.id;
      expect((await r.act({kind:'apply',profession:'cleaner',shift})).status).toBe(200);
      await place(r.headers,street);await r.full();
      expect((await r.clockIn()).shift).toMatchObject({passiveHours:0});
      const db=testDb(), mark=(back:number)=>db.query('UPDATE work_shifts SET passive_mark_day=game_days_now()-$2::float8/24 WHERE character_id=$1 AND ended_at IS NULL',[r.id,back]);
      await passiveWork(db as never,[r.id]);                       // the first minute only starts the count
      await mark(.5);await passiveWork(db as never,[r.id]);        // half an hour at the workplace: a quarter of it counts
      expect((await r.get()).shift!.passiveHours).toBeCloseTo(.5*passiveWork_.factor,3);
      await mark(10);await passiveWork(db as never,[r.id]);        // a long gap counts one step at most
      expect((await r.get()).shift!.passiveHours).toBeCloseTo((.5+passiveWork_.stepHours)*passiveWork_.factor,3);
      await place(r.headers,at('jobs'));                  // away from the workplace nothing counts
      await passiveWork(db as never,[r.id]);await mark(.5);await passiveWork(db as never,[r.id]);
      expect((await r.get()).shift!.passiveHours).toBeCloseTo((.5+passiveWork_.stepHours)*passiveWork_.factor,3);
      const left=(await r.act({kind:'resign'})).body;
      expect(left.receipt!.payMinor).toBe(Math.round(15000*((.5+passiveWork_.stepHours)*passiveWork_.factor)/shiftRules.hours));
    } finally {await r.server.close();}
  });
});
