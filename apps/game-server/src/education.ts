import {switchedOff,hastened,premiumRules} from '@life/game-config';
import {isMember} from './premium.ts';
import {randomInt} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import {courses,educationRules,institutions,missing} from '@life/game-config';
import type {EducationCommand,EducationState,Zone} from '@life/shared';
import {ageSql} from './age.ts';
import {documentsOf,experienceOf} from './documents.ts';
import {examBank} from './exams.ts';
import {transfer} from './ledger.ts';
import {lockState} from './life.ts';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {gainSkills} from './skills.ts';
import {transaction} from './transaction.ts';

class Refused extends Error {
  code:string;
  constructor(code:string) {super(code);this.code=code;}
}
const id={type:'string',pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'};
const only=(kind:string[],extra:Record<string,unknown>)=>({type:'object',additionalProperties:false,required:['kind',...Object.keys(extra)],properties:{kind:{enum:kind},...extra}});
const schema={oneOf:[
  only(['enroll','start_lesson','start_exam'],{course:{enum:Object.keys(courses)}}),
  only(['finish_lesson','cancel_lesson'],{id}),
  only(['submit_exam'],{id,answers:{type:'array',minItems:educationRules.examQuestions,maxItems:educationRules.examQuestions,items:{type:'integer',minimum:0,maximum:2}}}),
]};
type Paper={question:number;order:number[]}[];
type Enrolment={course:string;lessons:number;failed:boolean;done:boolean;today:number};

const enrolments=async(client:PoolClient,character:string)=>(await client.query<Enrolment>(
  `SELECT e.course,e.lessons,e.failed,e.completed_at IS NOT NULL AS done,
   (SELECT count(*)::int FROM course_lessons l WHERE l.character_id=e.character_id AND l.course=e.course AND l.completed AND l.day=floor(game_days_now())) AS today
   FROM course_enrolments e WHERE e.character_id=$1`,[character])).rows;
const readyForExam=(item:Enrolment)=>item.lessons>=courses[item.course].lessons&&!item.failed;
function shuffled(count:number) {
  const list=Array.from({length:count},(_,i)=>i);
  for(let i=count-1;i>0;i--) {const j=randomInt(i+1);[list[i],list[j]]=[list[j],list[i]];}
  return list;
}

async function educationState(client:PoolClient,character:string):Promise<EducationState> {
  const list=await enrolments(client,character);
  const {rows:documents}=await client.query<EducationState['documents'][number]>(
    `SELECT d.id,d.earned AS "earnedAt",e.score FROM (
       SELECT level AS id,earned_at AS earned FROM character_education WHERE character_id=$1
       UNION ALL SELECT certificate,earned_at FROM character_certificates WHERE character_id=$1) d
     LEFT JOIN course_enrolments e ON e.character_id=$1 AND e.course=d.id ORDER BY d.earned,d.id`,[character]);
  const {rows:[lesson]}=await client.query<NonNullable<EducationState['lesson']>>(
    'SELECT id,course,ready_at AS "readyAt" FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL',[character]);
  const {rows:[exam]}=await client.query<{id:string;course:string;paper:Paper}>(
    'SELECT id,course,paper FROM course_exams WHERE character_id=$1 AND submitted_at IS NULL',[character]);
  const {rows:[last]}=await client.query<{course:string;score:number}>(
    'SELECT course,score FROM course_exams WHERE character_id=$1 AND submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 1',[character]);
  return {documents,experience:await experienceOf(client,character),lesson:lesson??null,
    progress:list.map(item=>({course:item.course,enrolled:!item.done,lessons:Math.min(item.lessons,courses[item.course].lessons),today:item.today,failed:item.failed})),
    courses:Object.fromEntries(list.map(item=>{
      const bank=examBank[item.course], learned=Math.min(bank.length,Math.floor(item.lessons*bank.length/courses[item.course].lessons));
      return [item.course,{enrolled:!item.done,lessons:Math.min(item.lessons,courses[item.course].lessons),today:item.today,failed:item.failed,notes:bank.slice(0,learned).map(entry=>entry[0])}];
    })),
    exam:exam?{id:exam.id,course:exam.course,questions:exam.paper.map(({question,order})=>{
      const entry=examBank[exam.course][question];
      return {text:entry[1],choices:order.map(index=>entry[2+index] as string)};
    })}:null,
    lastExam:last?{...last,passed:last.score>=educationRules.passMark}:null};
}

async function requireCampus(client:PoolClient,character:string,course:string) {
  const {rows:[stored]}=await client.query<{zone:Zone}>('SELECT zone FROM character_positions WHERE character_id=$1',[character]);
  if((seats.get(character)??stored)?.zone!==institutions[courses[course].institution].campus) throw new Refused('WRONG_PLACE');
}

async function perform(client:PoolClient,character:string,body:EducationCommand) {
  if(body.kind==='enroll'&&switchedOff(`course:${body.course}`)) throw new Refused('SWITCHED_OFF');
  // The wallet row lock keeps every command of one character in a row, together with work, study and activities.
  const state=await lockState(client,character);
  const list=await enrolments(client,character);
  const touch=()=>client.query('UPDATE life_state SET revision=revision+1 WHERE character_id=$1',[character]);
  if('course' in body) {
    const course=courses[body.course], mine=list.find(item=>item.course===body.course);
    const documents=await documentsOf(client,character);
    if(documents.includes(body.course)) throw new Refused('COURSE_DONE');
    if(body.kind==='enroll') {
      if(mine) return;                                        // a repeated request never pays twice
      await requireCampus(client,character,body.course);
      const {rows:[me]}=await client.query<{age:number}>(`SELECT ${ageSql} AS age FROM characters WHERE id=$1`,[character]);
      if(me.age<course.minAge) throw new Refused('TOO_YOUNG');
      if(missing(course.needs,documents,await experienceOf(client,character)).length) throw new Refused('COURSE_NEEDS');
      if(state.balanceMinor<course.feeMinor) throw new Refused('INSUFFICIENT_FUNDS');
      let paid:string|null=null;
      if(course.feeMinor) {
        paid=await transfer(client,'treasury','wallet:'+character,course.feeMinor,'tuition');
        await client.query('UPDATE life_state SET balance_minor=balance_minor-$2 WHERE character_id=$1',[character,course.feeMinor]);
      }
      await client.query('INSERT INTO course_enrolments(character_id,course,transfer_id) VALUES ($1,$2,$3)',[character,body.course,paid]);
      await touch();
      return;
    }
    if(!mine) throw new Refused('COURSE_MISSING');
    await requireCampus(client,character,body.course);
    if((await client.query('SELECT 1 FROM course_exams WHERE character_id=$1 AND submitted_at IS NULL',[character])).rowCount) throw new Refused('EXAM_ACTIVE');
    if((await client.query('SELECT 1 FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('LESSON_ACTIVE');
    if(body.kind==='start_exam') {
      if(!readyForExam(mine)) throw new Refused('LESSONS_LEFT');
      const paper:Paper=shuffled(examBank[body.course].length).slice(0,educationRules.examQuestions).map(question=>({question,order:shuffled(3)}));
      await client.query('INSERT INTO course_exams(character_id,course,paper) VALUES ($1,$2,$3)',[character,body.course,JSON.stringify(paper)]);
      return;
    }
    if(readyForExam(mine)) throw new Refused('LESSONS_DONE');
    if(mine.today>=course.perDay) throw new Refused('LESSON_DAY_FULL');
    if((await client.query('SELECT 1 FROM need_activities WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('ACTIVITY_ACTIVE');
    if((await client.query('SELECT 1 FROM study_sessions WHERE character_id=$1 AND ended_at IS NULL',[character])).rowCount) throw new Refused('STUDY_ACTIVE');
    if(state.energy<educationRules.energy) throw new Refused('STUDY_TIRED');
    await client.query("INSERT INTO course_lessons(character_id,course,day,ready_at) VALUES ($1,$2,floor(game_days_now())::bigint,clock_timestamp()+$3*interval '1 second')",
      [character,body.course,await isMember(client,character)?hastened(educationRules.lessonSeconds,premiumRules.bonus.education):educationRules.lessonSeconds]);
    return;
  }
  if(body.kind==='submit_exam') {
    const {rows:[exam]}=await client.query<{course:string;paper:Paper;submitted:boolean}>(
      'SELECT course,paper,submitted_at IS NOT NULL AS submitted FROM course_exams WHERE id=$1 AND character_id=$2',[body.id,character]);
    if(!exam) throw new Refused('EXAM_MISSING');
    if(exam.submitted) return;                                // the first answers count
    await requireCampus(client,character,exam.course);
    // The first entry of a question's choices in the bank is the right one.
    const score=exam.paper.filter(({order},index)=>order[body.answers[index]]===0).length, passed=score>=educationRules.passMark;
    await client.query('UPDATE course_exams SET submitted_at=clock_timestamp(),score=$2 WHERE id=$1',[body.id,score]);
    if(passed) {
      const course=courses[exam.course];
      await client.query('UPDATE course_enrolments SET completed_at=clock_timestamp(),score=$3 WHERE character_id=$1 AND course=$2',[character,exam.course,score]);
      if(course.document.kind==='diploma') await client.query('INSERT INTO character_education(character_id,level) VALUES ($1,$2) ON CONFLICT DO NOTHING',[character,exam.course]);
      else await client.query('INSERT INTO character_certificates(character_id,certificate) VALUES ($1,$2) ON CONFLICT DO NOTHING',[character,exam.course]);
      await gainSkills(client,character,course.gains);
    } else await client.query('UPDATE course_enrolments SET failed=true WHERE character_id=$1 AND course=$2',[character,exam.course]);
    await touch();
    return;
  }
  const {rows:[open]}=await client.query<{id:string;course:string;ready:boolean}>(
    'SELECT id,course,ready_at<=clock_timestamp() AS ready FROM course_lessons WHERE character_id=$1 AND ended_at IS NULL',[character]);
  if(!open||open.id!==body.id) {
    if((await client.query('SELECT 1 FROM course_lessons WHERE id=$1 AND character_id=$2 AND completed=$3',[body.id,character,body.kind==='finish_lesson'])).rowCount) return;
    throw new Refused('LESSON_MISSING');
  }
  if(body.kind==='finish_lesson') {
    if(!open.ready) throw new Refused('LESSON_EARLY');
    await requireCampus(client,character,open.course);
    if(state.energy<educationRules.energy) throw new Refused('STUDY_TIRED');
    await client.query('UPDATE life_state SET energy=energy-$2 WHERE character_id=$1',[character,educationRules.energy]);
    await client.query('UPDATE course_enrolments SET lessons=lessons+1,failed=false WHERE character_id=$1 AND course=$2',[character,open.course]);
    await touch();
  }
  await client.query('UPDATE course_lessons SET ended_at=clock_timestamp(),completed=$2 WHERE id=$1',[open.id,body.kind==='finish_lesson']);
}

export function registerEducation(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const handle=async(request:FastifyRequest,body?:EducationCommand)=>{
    const user=await identity(request);
    if(!user) return {status:401,body:{code:'SIGN_IN'}};
    try {
      const result=await transaction(db,async client=>{
        const {rows:[character]}=await client.query<{id:string}>('SELECT id FROM characters WHERE user_id=$1',[user.id]);
        if(!character) throw new Refused('CHARACTER_REQUIRED');
        if(body) await perform(client,character.id,body);
        return {id:character.id,state:await educationState(client,character.id)};
      });
      if(body) {
        presenceBus.emit('needs',result.id);
        if(body.kind.endsWith('_lesson')) presenceBus.emit('activity',result.id,result.state.lesson?'lesson':'');
      }
      return {status:200,body:result.state};
    } catch(error) {
      if(!(error instanceof Refused)) throw error;
      return {status:error.code==='CHARACTER_REQUIRED'?404:409,body:{code:error.code}};
    }
  };
  api.get('/education',async(request,reply)=>{const result=await handle(request);return reply.code(result.status).send(result.body);});
  api.post<{Body:EducationCommand}>('/education/action',{schema:{body:schema}},async(request,reply)=>{
    const result=await handle(request,request.body);return reply.code(result.status).send(result.body);
  });
}
