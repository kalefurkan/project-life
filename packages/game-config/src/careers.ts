import type {SkillId} from './index.ts';
import {documentNames} from './education.ts';
import {lacking,professions,type Profession} from './professions.ts';

/** One thing a promotion asks for; `have` and `need` are ready to show. */
export type Criterion={key:'experience'|'tasks'|'skill'|'education'|'performance'|'rating'|'position';name:string;need:string;have:string;ok:boolean};
export const criterionNames={experience:'Mesleki deneyim',tasks:'Tamamlanan görevler',skill:'Beceri seviyesi',education:'Eğitim seviyesi',performance:'Çalışma performansı',rating:'İşveren değerlendirmesi',position:'Pozisyon uygunluğu'} as const;
export const careerModes={auto:'Otomatik',employer:'İşveren onaylı',owner:'Kendi işletmenle'} as const;
export const careerRules={
  /** The employer answers a request after this many game hours. */
  answerHours:3,
  /** Higher posts one profession has in the city: at least this many, one for every few workers. Whoever has not worked for a while frees the post. */
  seats:5,workersPerSeat:4,idleDays:12,
  /** Only the last shifts count as performance. */
  shifts:8,fullShiftHours:6,chainStaff:4,
};
const show=(value:number)=>value.toLocaleString('tr-TR',{maximumFractionDigits:1});

export type ShiftRecord={worked:number;duties:number;failed:number;flags:number;reason:string};
/** How well the last shifts went, 0–100: right work, time at work, nothing suspicious. */
export function performanceOf(list:ShiftRecord[]) {
  if(!list.length) return 0;
  const score=(s:ShiftRecord)=>Math.max(0,(s.duties?60*s.duties/(s.duties+s.failed):0)+40*Math.min(1,s.worked/careerRules.fullShiftHours)-15*s.flags);
  return Math.round(list.reduce((sum,s)=>sum+score(s),0)/list.length);
}
/** What the game as an employer says, 1–5 stars. A player as an employer would simply replace this number. */
export function ratingOf(list:ShiftRecord[]) {
  if(!list.length) return 0;
  const mean=(of:(s:ShiftRecord)=>number)=>list.reduce((sum,s)=>sum+of(s),0)/list.length;
  const stars=3+(mean(s=>s.duties)>=4?1:0)+(list.every(s=>!s.failed&&!s.flags)?1:0)-(mean(s=>s.worked)<4?1:0)-(list.some(s=>s.reason==='review')?1:0);
  return Math.max(1,Math.min(5,stars));
}

export type CareerFacts={
  xp:number;tasks:number;competence:number;performance:number;rating:number;shifts:number;seatsTaken:number;workers:number;
  documents:readonly string[];level:(skill:SkillId)=>number;xpOf:Readonly<Record<string,number>>;
  company:{sector:string;limited:boolean;staff:number}|null;
};
const sectorNames:Record<string,string>={retail:'Perakende',services:'Hizmet',construction:'İnşaat',logistics:'Lojistik',technology:'Teknoloji'};
export const businessText=(b:{sector:string;chain:boolean})=>b.chain?`${sectorNames[b.sector]} sektöründe, en az ${careerRules.chainStaff} çalışanı olan limited şirket`:`${sectorNames[b.sector]} sektöründe kendi şirketin`;
/** Everything the next title of this profession asks for, with what the character has. */
export function careerCriteria(p:Profession,rank:number,me:CareerFacts,skillName:(skill:SkillId)=>string):Criterion[] {
  const next=p.career[rank+1], seats=Math.max(careerRules.seats,Math.ceil(me.workers/careerRules.workersPerSeat));
  if(!next) return [];
  const papers=[...lacking(p,{age:999,documents:me.documents,level:me.level,xp:me.xpOf},skillName),
    ...next.documents.filter(group=>!group.some(id=>me.documents.includes(id))).map(group=>group.map(id=>documentNames[id]).join(' veya '))];
  const row=(key:Criterion['key'],need:string,have:string,ok:boolean):Criterion=>({key,name:key==='rating'&&p.selfEmployed?'Müşteri değerlendirmesi':criterionNames[key],need,have,ok});
  return [
    row('experience',`${next.minXp} XP`,`${me.xp} XP`,me.xp>=next.minXp),
    row('skill',`Yeterlilik ${show(next.competence)}`,show(me.competence),me.competence>=next.competence),
    row('tasks',`${next.tasks} görev`,`${me.tasks} görev`,me.tasks>=next.tasks),
    row('education',papers.length?papers.join(' · '):'Gereken belgeler',papers.length?'Eksik':'Tamam',!papers.length),
    row('performance',`%${next.performance} · ${next.shifts} vardiya`,`%${me.performance} · ${me.shifts} vardiya`,me.performance>=next.performance&&me.shifts>=next.shifts),
    row('rating',`${next.rating}/5`,me.rating?`${me.rating}/5`:'Henüz yok',me.rating>=next.rating),
    next.business
      ?row('position',businessText(next.business),me.company?'Şirketin var':'Şirketin yok',Boolean(me.company&&me.company.sector===next.business.sector&&(!next.business.chain||me.company.limited&&me.company.staff>=careerRules.chainStaff)))
      :next.mode==='employer'?row('position','Boş kadro',`${Math.max(0,seats-me.seatsTaken)} boş`,me.seatsTaken<seats)
      :row('position','Açık sözleşme','Var',true),
  ];
}
/** Professions that this one opens: the side branches of its tree. */
export const branchesOf=(id:string)=>Object.values(professions).filter(p=>id in p.experience).map(p=>({id:p.id,name:p.name,minXp:p.experience[id]}));

// ————— Companies of players
export type CompanyRank={name:string;minXp:number;records:number;competence:number;performance:number;rating:number;mode:'auto'|'employer';
  role?:'lead'|'director';seats?:number;minAge?:number;documents?:string[][];seniorAge?:boolean};
export const companyCareerRules={
  xpPerShift:10,raisePercent:8,
  /** A company keeps titles up to this one when a new one hires the person. */
  carriedRank:3,seniorAge:40,
  ranks:[
    {name:'Stajyer',minXp:0,records:0,competence:0,performance:0,rating:0,mode:'auto'},
    {name:'Junior Çalışan',minXp:30,records:9,competence:0,performance:40,rating:0,mode:'auto'},
    {name:'Uzman',minXp:80,records:15,competence:1.5,performance:50,rating:0,mode:'auto'},
    {name:'Kıdemli Uzman',minXp:150,records:21,competence:2,performance:60,rating:0,mode:'auto',seniorAge:true},
    {name:'Takım Lideri',minXp:220,records:27,competence:2.5,performance:65,rating:3.5,mode:'employer',role:'lead',seats:3},
    {name:'Müdür',minXp:300,records:36,competence:3,performance:70,rating:3.5,mode:'employer',role:'lead',seats:2,documents:[['uni_business','management']]},
    {name:'Direktör',minXp:400,records:45,competence:3.2,performance:75,rating:4,mode:'employer',role:'director',seats:2,minAge:25,documents:[['uni_business','management']]},
    {name:'Genel Müdür',minXp:520,records:54,competence:3.6,performance:80,rating:4,mode:'employer',role:'director',seats:1,minAge:25,documents:[['uni_business','management']]},
    {name:'CEO',minXp:660,records:63,competence:4,performance:85,rating:4.5,mode:'employer',role:'director',seats:1,minAge:25,documents:[['uni_business','management']]},
  ] as CompanyRank[],
};
/** A wrong folder costs a fifth of the shift's mark. */
export const companyPerformance=(mistakes:number[])=>mistakes.length?Math.round(mistakes.reduce((sum,n)=>sum+Math.max(0,100-20*n),0)/mistakes.length):0;
export type CompanyFacts={xp:number;records:number;competence:number;performance:number;rating:number|null;age:number;documents:readonly string[];role:string;seatsTaken:number};
export function companyCriteria(rank:number,me:CompanyFacts):Criterion[] {
  const next=companyCareerRules.ranks[rank+1];
  if(!next) return [];
  const senior=!next.seniorAge||me.age>=companyCareerRules.seniorAge||me.documents.some(id=>id.startsWith('uni_'));
  const papers=(next.documents??[]).filter(group=>!group.some(id=>me.documents.includes(id))).map(group=>group.map(id=>documentNames[id]).join(' veya '));
  const roleOk=!next.role||me.role==='director'||me.role===next.role, young=Boolean(next.minAge&&me.age<next.minAge), full=Boolean(next.seats&&me.seatsTaken>=next.seats);
  const row=(key:Criterion['key'],need:string,have:string,ok:boolean):Criterion=>({key,name:criterionNames[key],need,have,ok});
  return [
    row('experience',`${next.minXp} XP`,`${me.xp} XP`,me.xp>=next.minXp),
    row('skill',next.competence?`Yeterlilik ${show(next.competence)}`:'Gerekmez',show(me.competence),me.competence>=next.competence),
    row('tasks',`Bu şirkette ${next.records} kayıt`,`${me.records} kayıt`,me.records>=next.records),
    row('education',next.seniorAge?`${companyCareerRules.seniorAge} yaş veya üniversite diploması`:papers.length?papers.join(' · '):next.documents?'Yönetim belgesi':'Gerekmez',senior&&!papers.length?'Tamam':'Eksik',senior&&!papers.length),
    row('performance',`%${next.performance}`,`%${me.performance}`,me.performance>=next.performance),
    row('rating',next.rating?`${show(next.rating)}/5`:'Kötü not olmaması',me.rating===null?'Henüz yok':`${show(me.rating)}/5`,next.rating?(me.rating??0)>=next.rating:me.rating===null||me.rating>=2.5),
    row('position',next.role?`${next.role==='director'?'Direktör':'Sorumlu'} rolü, boş kadro${next.minAge?`, ${next.minAge} yaş`:''}`:'Açık sözleşme',!roleOk?'Rolün uygun değil':young?'Yaşın uygun değil':full?'Kadro dolu':'Uygun',roleOk&&!young&&!full),
  ];
}
