import {randomUUID} from 'node:crypto';
import {describe,expect,it,test} from 'vitest';
import {campuses,courses,documentNames,educationRules,futureGates,institutions,missing,openGates as tradeGates,professionGates,opens,skills,skillLevelXp} from '../packages/game-config/src/index';
import {classDesks,classSeats,portals,walkable} from '../packages/world-system/src/index';
import {findPath} from '../packages/game-engine/src/index';
import {examBank} from '../apps/game-server/src/exams';
import {createServer} from '../apps/game-server/src/server';
import type {EducationState,LifeState,SkillState} from '../packages/shared/src/index';
import {certify,credit,grow,place,spots,testDb,type At} from './support';

const openGates=[...tradeGates,...professionGates];
describe('education rules',()=>{
  it('has the eleven institutions, each with a place and at least one course',()=>{
    expect(Object.values(institutions).map(item=>item.name)).toEqual(['Lise','Meslek lisesi','Üniversite','Mesleki eğitim merkezi','Sürücü kursu','Polis akademisi',
      'Askerî akademi','Yönetim akademisi','Dil kursu','Teknik eğitim merkezi','İş güvenliği eğitim merkezi']);
    for(const id of Object.keys(institutions)) expect(Object.values(courses).some(course=>course.institution===id)).toBe(true);
    for(const campus of Object.values(institutions)) expect(campus.campus in campuses).toBe(true);
  });
  it('gives every course a document, skills, questions and something it opens',()=>{
    const kinds=new Set<string>();
    for(const [id,course] of Object.entries(courses)) {
      kinds.add(course.document.kind);
      expect(Object.keys(course.gains).length).toBeGreaterThan(0);
      for(const skill of Object.keys(course.gains)) expect(skill in skills).toBe(true);
      expect(examBank[id]).toHaveLength(educationRules.examQuestions);
      for(const item of examBank[id]) expect(new Set(item.slice(2)).size).toBe(3);
      expect(opens(id,[...openGates,...futureGates]).length,id).toBeGreaterThan(0);
      for(const group of course.needs.anyOf??[]) for(const needed of group) expect(needed in documentNames).toBe(true);
      // Scaled time: the longest education takes days of play, never years.
      expect(Math.ceil(course.lessons/course.perDay)).toBeLessThanOrEqual(4);
    }
    expect([...kinds].sort()).toEqual(['certificate','diploma','licence']);
    for(const gate of [...openGates,...futureGates]) for(const group of gate.anyOf??[]) for(const id of group) expect(id in courses).toBe(true);
  });
  it('asks some jobs for a diploma, some for experience and some for a licence',()=>{
    expect(new Set(openGates.map(gate=>gate.by))).toEqual(new Set(['licence','certificate','experience','diploma']));
    expect(missing({anyOf:[['high_school','vocational_school']],experience:{courier:36}},['basic'],{courier:10})).toEqual(['Lise diploması veya Meslek lisesi diploması','Kurye deneyimi 36 XP']);
    expect(missing({anyOf:[['high_school','vocational_school']]},['vocational_school'],{})).toEqual([]);
  });
  it('lets a player reach every classroom seat',()=>{
    for(const seat of classSeats) {
      expect(walkable('school',seat)).toBe(true);
      for(const campus of Object.keys(campuses) as (keyof typeof campuses)[]) expect(findPath(campus,portals[campus].spawn,seat).length).toBeGreaterThan(0);
    }
    expect(walkable('jobs',classDesks[0])).toBe(false);
  });
});

const run=process.env.LIFE_TEST_DATABASE_URL?test:test.skip;
const at=(zone:keyof typeof campuses):At=>({zone,...portals[zone].spawn});
async function rig() {
  const server=createServer(false,process.env.LIFE_TEST_DATABASE_URL), write={'x-life-request':'1'};
  const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Education-test-passphrase-5'}});
  const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
  const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).json().character.id as string;
  await server.inject({method:'GET',url:'/api/life',headers});
  const post=async<T>(url:string,payload:object)=>{const r=await server.inject({method:'POST',url,headers,payload});return {status:r.statusCode,body:r.json() as T&{code?:string}};};
  const edu=(body:object)=>post<EducationState>('/api/education/action',body);
  const lesson=async(course:string)=>{
    await testDb().query('UPDATE life_state SET energy=90 WHERE character_id=$1',[id]);
    const open=await edu({kind:'start_lesson',course});
    if(open.status!==200) return open;
    await testDb().query('UPDATE course_lessons SET ready_at=clock_timestamp() WHERE id=$1',[open.body.lesson!.id]);
    return edu({kind:'finish_lesson',id:open.body.lesson!.id});
  };
  const exam=async(course:string,right:number)=>{
    const open=(await edu({kind:'start_exam',course})).body.exam!;
    const answers=open.questions.map((question,index)=>{
      const item=examBank[course].find(entry=>entry[1]===question.text)!, good=question.choices.indexOf(item[2]);
      return index<right?good:(good+1)%3;
    });
    return {paper:open,body:{kind:'submit_exam',id:open.id,answers}};
  };
  const pass=async(course:string)=>{
    expect((await edu({kind:'enroll',course})).status).toBe(200);
    for(let i=0;i<courses[course].lessons;i++) {
      // Yesterday's lessons do not fill today.
      await testDb().query('UPDATE course_lessons SET day=day-1 WHERE character_id=$1',[id]);
      expect((await lesson(course)).status).toBe(200);
    }
    const paper=await exam(course,4);
    return edu(paper.body);
  };
  return {server,headers,id,edu,lesson,exam,pass,post,
    get:async()=>(await server.inject({method:'GET',url:'/api/education',headers})).json() as EducationState,
    life:(body:object)=>post<LifeState>('/api/life/action',{requestId:randomUUID(),...body}),
    skill:(body:object)=>post<SkillState>('/api/skills/action',body),
    balance:async()=>Number((await testDb().query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b)};
}

run('a driving course costs once, has its place, daily limit and exam, and its licence opens the courier job',async()=>{
  const r=await rig();
  try {
    expect((await r.server.inject({method:'GET',url:'/api/education'})).statusCode).toBe(401);
    expect((await r.get()).documents.map(item=>item.id)).toEqual(['basic']);
    expect((await r.edu({kind:'enroll',course:'flying'})).status).toBe(400);
    expect((await r.edu({kind:'enroll',course:'driving_b'})).body.code).toBe('WRONG_PLACE');
    await place(r.headers,at('jobs'));
    expect((await r.edu({kind:'enroll',course:'driving_b'})).body.code).toBe('TOO_YOUNG');
    await grow(r.headers,2);
    await place(r.headers,spots.market);
    expect((await r.life({kind:'accept_delivery'})).body.code).toBe('LICENCE_REQUIRED');
    await place(r.headers,at('jobs'));
    expect((await r.edu({kind:'start_lesson',course:'driving_b'})).body.code).toBe('COURSE_MISSING');
    const before=await r.balance();
    expect((await Promise.all([1,2,3].map(()=>r.edu({kind:'enroll',course:'driving_b'})))).map(item=>item.status)).toEqual([200,200,200]);
    expect(before-await r.balance()).toBe(courses.driving_b.feeMinor);
    const {rows:[ledger]}=await testDb().query(
      "SELECT (SELECT coalesce(sum(CASE WHEN debit_account=$1 THEN amount_minor ELSE -amount_minor END),0)::int FROM ledger_transfers WHERE debit_account=$1 OR credit_account=$1) AS sum",['wallet:'+r.id]);
    expect(ledger.sum).toBe(await r.balance());
    expect((await r.edu({kind:'start_exam',course:'driving_b'})).body.code).toBe('LESSONS_LEFT');

    const open=(await r.edu({kind:'start_lesson',course:'driving_b'})).body.lesson!;
    expect((await r.edu({kind:'start_lesson',course:'driving_b'})).body.code).toBe('LESSON_ACTIVE');
    expect((await r.edu({kind:'finish_lesson',id:open.id})).body.code).toBe('LESSON_EARLY');
    await testDb().query('UPDATE course_lessons SET ready_at=clock_timestamp() WHERE id=$1',[open.id]);
    await place(r.headers,spots.street);
    expect((await r.edu({kind:'finish_lesson',id:open.id})).body.code).toBe('WRONG_PLACE');
    await place(r.headers,at('jobs'));
    const twice=await Promise.all([1,2].map(()=>r.edu({kind:'finish_lesson',id:open.id})));
    expect(twice.map(item=>item.body.courses.driving_b.lessons)).toEqual([1,1]);
    expect(twice[0].body.courses.driving_b.notes).toHaveLength(1);
    const left=(await r.edu({kind:'start_lesson',course:'driving_b'})).body.lesson!;
    expect((await r.edu({kind:'cancel_lesson',id:left.id})).body.courses.driving_b.lessons).toBe(1);
    await r.lesson('driving_b');
    expect((await r.lesson('driving_b')).body.courses.driving_b).toMatchObject({lessons:3,today:3});
    expect((await r.lesson('driving_b')).body.code).toBe('LESSONS_DONE');

    // The answers never travel with the paper, and a failed exam asks for one more lesson.
    const failed=await r.exam('driving_b',2);
    expect(Object.keys(failed.paper.questions[0]).sort()).toEqual(['choices','text']);
    expect((await r.edu({kind:'start_exam',course:'driving_b'})).body.code).toBe('EXAM_ACTIVE');
    expect((await r.edu({...failed.body,answers:[0,1]})).status).toBe(400);
    const result=await r.edu(failed.body);
    expect(result.body.lastExam).toEqual({course:'driving_b',score:2,passed:false});
    expect(result.body.documents.map(item=>item.id)).toEqual(['basic']);
    expect((await r.edu({kind:'start_exam',course:'driving_b'})).body.code).toBe('LESSONS_LEFT');
    expect((await r.lesson('driving_b')).status).toBe(200);
    const good=await r.exam('driving_b',3);
    const done=await Promise.all([1,2].map(()=>r.edu(good.body)));
    expect(done.map(item=>item.status)).toEqual([200,200]);
    expect(done[0].body.documents.find(item=>item.id==='driving_b')).toMatchObject({score:3});
    expect((await r.skill({kind:'promote',trade:'market'})).body.code).toBe('PROMOTION_UNQUALIFIED');
    const skillsNow=(await r.server.inject({method:'GET',url:'/api/skills',headers:r.headers})).json() as SkillState;
    expect(skillsNow.skills.driving).toBe(courses.driving_b.gains.driving);
    expect((await r.edu({kind:'enroll',course:'driving_b'})).body.code).toBe('COURSE_DONE');
    await place(r.headers,spots.market);
    expect((await r.life({kind:'accept_delivery'})).status).toBe(200);
  } finally {await r.server.close();}
},30000);

run('safety opens the site, experience opens the mastery course, diplomas open the next level',async()=>{
  const r=await rig();
  try {
    await grow(r.headers,6);
    await credit(r.headers,100000);
    await place(r.headers,spots.depot);
    expect((await r.life({kind:'start_construction'})).body.code).toBe('SAFETY_REQUIRED');
    await place(r.headers,at('jobs'));
    await r.pass('safety');
    await place(r.headers,spots.depot);
    expect((await r.life({kind:'start_construction'})).status).toBe(200);

    await place(r.headers,at('jobs'));
    expect((await r.edu({kind:'enroll',course:'master_barber'})).body.code).toBe('COURSE_NEEDS');
    await testDb().query('UPDATE life_state SET barber_xp=90 WHERE character_id=$1',[r.id]);
    await testDb().query("INSERT INTO character_careers(character_id,trade,rank) VALUES ($1,'barber',1),($1,'office',1)",[r.id]);
    for(const skill of ['handcraft','creativity','persuasion','computer','problem','intelligence']) await testDb().query(
      'INSERT INTO character_skills VALUES ($1,$2,$3) ON CONFLICT (character_id,skill) DO UPDATE SET xp=$3',[r.id,skill,skillLevelXp(8)]);
    expect((await r.skill({kind:'promote',trade:'barber'})).body.code).toBe('DOCUMENT_REQUIRED');
    await r.pass('master_barber');
    expect((await r.skill({kind:'promote',trade:'barber'})).body.careers.barber.rank).toBe(2);

    await testDb().query('UPDATE life_state SET office_xp=60 WHERE character_id=$1',[r.id]);
    expect((await r.skill({kind:'promote',trade:'office'})).body.code).toBe('DOCUMENT_REQUIRED');
    await place(r.headers,at('university'));
    expect((await r.edu({kind:'enroll',course:'uni_law'})).body.code).toBe('COURSE_NEEDS');
    await place(r.headers,at('school'));
    const school=await r.pass('high_school');
    expect(school.body.documents.map(item=>item.id)).toContain('high_school');
    const {rows}=await testDb().query('SELECT level FROM character_education WHERE character_id=$1 ORDER BY level',[r.id]);
    expect(rows.map(row=>row.level)).toEqual(['basic','high_school']);
    expect((await r.skill({kind:'promote',trade:'office'})).body.careers.office.rank).toBe(2);
    await place(r.headers,at('university'));
    expect((await r.pass('uni_law')).body.documents.map(item=>item.id)).toContain('uni_law');
    await place(r.headers,at('police'));
    for(const course of ['police','military']) expect((await r.pass(course)).body.documents.map(item=>item.id)).toContain(course);
  } finally {await r.server.close();}
},60000);

run('a game day holds a limited number of lessons, and learning raises the limit of own study',async()=>{
  const r=await rig();
  try {
    await place(r.headers,at('school'));
    await r.edu({kind:'enroll',course:'high_school'});
    for(let i=0;i<courses.high_school.perDay;i++) expect((await r.lesson('high_school')).status).toBe(200);
    expect((await r.lesson('high_school')).body.code).toBe('LESSON_DAY_FULL');
    await testDb().query('UPDATE course_lessons SET day=day-1 WHERE character_id=$1',[r.id]);
    await testDb().query('UPDATE life_state SET energy=2 WHERE character_id=$1',[r.id]);
    expect((await r.edu({kind:'start_lesson',course:'high_school'})).body.code).toBe('STUDY_TIRED');
    expect((await r.lesson('high_school')).status).toBe(200);
    await place(r.headers,{zone:'lodging',x:0,z:0});
    await testDb().query('INSERT INTO character_skills VALUES ($1,$2,$3)',[r.id,'driving',skillLevelXp(3)]);
    expect((await r.skill({kind:'start_study',skill:'driving'})).body.code).toBe('STUDY_LIMIT');
    await certify(r.headers,'driving_b');
    expect((await r.skill({kind:'start_study',skill:'driving'})).status).toBe(200);
    await place(r.headers,at('school'));
    expect((await r.edu({kind:'start_lesson',course:'high_school'})).body.code).toBe('STUDY_ACTIVE');
  } finally {await r.server.close();}
},30000);

run('every campus is a door the server accepts, and a lesson blocks other activities',async()=>{
  const r=await rig();
  try {
    for(const campus of Object.keys(campuses) as (keyof typeof campuses)[]) {
      await place(r.headers,{zone:'district',...portals[campus].outside});
      const {rows:[row]}=await testDb().query('SELECT sequence::int AS s FROM character_positions WHERE character_id=$1',[r.id]);
      const entered=await r.server.inject({method:'POST',url:'/api/presence/portal',headers:r.headers,payload:{portal:campus,direction:'enter',sequence:Number(row.s)+1,zone:'district',...portals[campus].outside}});
      expect(entered.json()).toMatchObject({accepted:true,zone:campus});
    }
    await place(r.headers,at('school'));
    await r.edu({kind:'enroll',course:'high_school'});
    await r.edu({kind:'start_lesson',course:'high_school'});
    await place(r.headers,{zone:'lodging',x:-.7,z:-1.6});
    expect((await r.post('/api/life/activity',{kind:'start',activity:'sleep'})).body.code).toBe('LESSON_ACTIVE');
    expect((await r.skill({kind:'start_study',skill:'law'})).body.code).toBe('LESSON_ACTIVE');
  } finally {await r.server.close();}
},30000);
