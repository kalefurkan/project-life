import {useState} from 'react';
import {barberRules,constructionRules,courierRules,courses,institutions,jobMinAge,marketTasks,missing,officeTasks,professions,starterQuests} from '@life/game-config';
import {hostOf,isOutdoor,specOf,workplaces} from '@life/world-system';
import type {CharacterProgress,CompanyState,EducationState,HoodZone,Point,WorkState,Zone} from '@life/shared';
import {formatBalance} from './life';

type Row={id:string;title:string;note:string;action:string;run:()=>void;hot?:boolean};
type Props={profile?:CharacterProgress;education?:EducationState;work?:WorkState;company?:CompanyState;age:number;here:HoodZone;site:Point;hoodOpen:(id:HoodZone)=>boolean;
  onProfile:()=>void;onEducation:()=>void;onJobs:()=>void;onCompany:()=>void;onExpand:()=>void;onSide:(zone:Zone,at?:Point)=>void;compact?:boolean};
type Tab='quests'|'courses'|'jobs';
const names:Record<Tab,string>={quests:'Görev',courses:'Eğitim',jobs:'İş'};
const money=(minor:number)=>`₺ ${formatBalance(minor)}`;

/** Everything the character may start now: tasks, courses it meets the conditions of, and work. */
export function openRows(p:Props):Record<Tab,Row[]> {
  const quests:Row[]=(p.profile?.quests??[]).filter(quest=>!quest.claimed).flatMap(quest=>{
    const info=starterQuests.find(item=>item.id===quest.id);
    return info?[{id:quest.id,title:info.title,note:quest.done?`Ödül hazır · ${money(info.rewardMinor)}`:`${info.hint} · ${money(info.rewardMinor)}`,action:quest.done?'Ödülü al':'Aç',run:p.onProfile,hot:quest.done}]:[];
  }).sort((a,b)=>Number(b.hot)-Number(a.hot));
  const owned=p.education?.documents.map(item=>item.id)??[];
  const lessons:Row[]=!p.education?[]:Object.entries(courses).filter(([id,course])=>!owned.includes(id)&&(p.education!.courses[id]?.enrolled||p.age>=course.minAge&&!missing(course.needs,owned,p.education!.experience).length)).map(([id,course])=>{
    const mine=p.education!.courses[id];
    return {id,title:course.name,hot:Boolean(mine?.enrolled),note:mine?.enrolled?`Sürüyor · ${mine.lessons}/${course.lessons} ders`:`${institutions[course.institution].name} · ${course.feeMinor?money(course.feeMinor):'Ücretsiz'}`,
      action:mine?.enrolled?'Devam et':'İncele',run:p.onEducation};
  }).sort((a,b)=>Number(b.hot)-Number(a.hot));
  const side=(id:string,title:string,trade:keyof typeof jobMinAge,payMinor:number,zone:Zone,at?:Point):Row[]=>p.age<jobMinAge[trade]?[]:[{id,title,note:`Günlük iş · ${money(payMinor)}`,action:'Yürü',run:()=>p.onSide(zone,at)}];
  const mine=p.work?.employment&&professions[p.work.employment.profession];
  const posts:Row[]=!p.work?[]:mine?[]:Object.values(professions).filter(job=>job.entry==='open'&&p.age>=job.minAge&&!p.work!.lacking[job.id]?.length).flatMap(job=>{
    const {zone}=workplaces[job.workplace], host:HoodZone=job.workplace==='street'?p.here:isOutdoor(zone)?zone:hostOf(zone,p.here), closed=!p.hoodOpen(host);
    const place=workplaces[job.workplace].name.replace('Çınar ','');
    return closed?[]:[{id:'post-'+job.id,title:job.name,note:`${place}${host===p.here?'':` · ${specOf[host].name}`} · ${money(job.salary.start)}/gün`,action:'Başvur',run:p.onJobs}];
  });
  const jobs:Row[]=[
    ...mine?[{id:'own',title:`İşin: ${mine.name}`,note:p.work!.shift?'Vardiyan açık':p.work!.shiftToday?'Bugünkü vardiya bitti':'Vardiyaya başlayabilirsin',action:'Aç',run:p.onJobs,hot:true}]:[],
    ...side('market','Markette raf düzenle','market',marketTasks.shelf_stock.payMinor,'market'),...side('courier','Paket teslim et','courier',courierRules.payMinor,'market'),
    ...side('barber','Berberde saç kes','barber',barberRules.payMinor,'barber'),...side('office','Ofiste evrak düzenle','office',officeTasks.sort_mail.payMinor,'office'),
    ...side('construction','Şantiyede malzeme taşı','construction',constructionRules.payMinor,p.here,p.site),
    ...(p.company?.listings??[]).filter(item=>p.age>=item.minAge&&!p.company?.employment).map(item=>({id:'ad-'+item.id,title:item.title,note:`${item.companyName} · ${money(item.wageMinor)}/gün`,action:'İlanı aç',run:p.onCompany,hot:true})),
    ...posts];
  return {quests,courses:lessons,jobs};
}

/** The list under the starter tasks; on phones only the counts stay on screen and the list opens as a panel. */
export function Openings(p:Props) {
  const rows=openRows(p);
  const [tab,setTab]=useState<Tab>(()=>rows.quests.length?'quests':'jobs'), [open,setOpen]=useState(!p.compact);
  const small=()=>matchMedia('(pointer:coarse),(max-width:700px),(max-height:700px)').matches;
  const tabs=<div className="openings-tabs" role="group" aria-label="Açık fırsatlar">{(Object.keys(names) as Tab[]).map(id=><button key={id} aria-pressed={open&&tab===id} onClick={()=>{
    if(p.compact&&small()) {p.onExpand();return;}
    setOpen(!p.compact||!(open&&tab===id));setTab(id);
  }}><b>{rows[id].length}</b>{names[id]}</button>)}</div>;
  return <section className={p.compact?'openings':'openings openings-full'} aria-label="Açık görevler, eğitimler ve işler">
    {p.compact&&<strong>Sana açık olanlar</strong>}
    {tabs}
    {open&&<ul>{rows[tab].map(row=><li key={row.id} className={row.hot?'lead':undefined}><div><b>{row.title}</b><small>{row.note}</small></div><button aria-label={`${row.title}: ${row.action}`} onClick={row.run}>{row.action}</button></li>)}
      {!rows[tab].length&&<li><small>Şu an açık {names[tab].toLocaleLowerCase('tr')} yok.</small></li>}</ul>}
  </section>;
}
