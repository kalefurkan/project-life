import type {HoodBranch,HoodLock,HoodZone} from '@life/shared';
import {hoodIds,specOf} from './hoods.ts';

/**
 * Neighbourhoods open with the player's development. The same rules hold for every birthplace:
 * only the distance from home and the character of the place count.
 */
export const branches:Record<HoodBranch,string>={xp:'Deneyim',wealth:'Varlık',education:'Eğitim',career:'Kariyer',quests:'Görevler'};
export const branchCaps:Record<HoodBranch,number>={xp:30,wealth:30,education:25,career:25,quests:6};
export type Growth={xp:number;wealthMinor:number;documents:number;employed:boolean;rank:number;professionXp:number;company:boolean;quests:number;
  /** Rooms of the current profession and the level of every skill. */
  workplace?:string;skills:Record<string,number>};
export const noGrowth:Growth={xp:0,wealthMinor:0,documents:0,employed:false,rank:0,professionXp:0,company:false,quests:0,skills:{}};

/** Points of one character. Roots, so early steps count most and no single branch replaces the others. */
export function growthPoints(g:Growth):Record<HoodBranch,number> {
  const raw:Record<HoodBranch,number>={xp:Math.sqrt(g.xp)/2,wealth:Math.sqrt(Math.max(0,g.wealthMinor)/1000),education:Math.max(0,g.documents)*4,
    career:(g.employed?6:0)+g.rank*3+Math.sqrt(g.professionXp)/4+(g.company?6:0),quests:g.quests};
  return Object.fromEntries((Object.keys(branchCaps) as HoodBranch[]).map(key=>[key,Math.min(branchCaps[key],Math.floor(raw[key]+1e-9))])) as Record<HoodBranch,number>;
}
/** What a kind of place cares about, and the skill that makes somebody a specialist there. */
const characterOf:Record<string,[HoodBranch,string]>={
  Orman:['xp','stamina'],Maden:['career','technical'],Enerji:['career','technical'],Dağ:['xp','stamina'],Bağ:['xp','handcraft'],Tarım:['xp','handcraft'],
  Kampüs:['education','intelligence'],Banliyö:['wealth','communication'],İstasyon:['career','driving'],Sanayi:['career','handcraft'],Lojistik:['career','driving'],Havaalanı:['career','driving'],
  Teknopark:['education','computer'],Kamu:['education','law'],'Merkez mahalle':['xp','communication'],Metropol:['wealth','finance'],Spor:['xp','strength'],'Eski şehir':['xp','trade'],Sağlık:['education','medicine'],
  Askerî:['career','military'],Kültür:['education','creativity'],Balıkçı:['xp','stamina'],Plaj:['wealth','communication'],Marina:['wealth','persuasion'],Liman:['career','strength'],Tersane:['career','building'],Burun:['xp','problem'],
  OSB:['career','technical'],Plaza:['wealth','finance'],'Spor ve sosyal':['xp','strength'],Villa:['wealth','communication'],
};
export const specialistLevel=3;
export const hoodDistance=(a:HoodZone,b:HoodZone)=>Math.abs(specOf[a].col-specOf[b].col)+Math.abs(specOf[a].row-specOf[b].row);
export function hoodDemand(home:HoodZone,to:HoodZone) {
  const steps=hoodDistance(home,to), [branch,skill]=characterOf[specOf[to].theme];
  return {steps,points:steps?6+8*steps:0,branch,least:steps?Math.min(16,2+2*steps):0,skill};
}
/** How far a character is from opening a neighbourhood. */
export function lockOf(home:HoodZone,to:HoodZone,g:Growth):HoodLock {
  const d=hoodDemand(home,to), mine=growthPoints(g), total=Object.values(mine).reduce((a,b)=>a+b,0);
  const specialist=(specOf[to].rooms??[]).includes('w_'+g.workplace)||(g.skills[d.skill]??0)>=specialistLevel;
  const points=specialist?Math.ceil(d.points*.75):d.points, least=specialist?0:d.least;
  return {hood:to,open:!d.steps||total>=points&&mine[d.branch]>=least,points:total,need:points,branch:d.branch,branchPoints:mine[d.branch],branchNeed:least,skill:d.skill,specialist};
}
export const openHoods=(home:HoodZone,g:Growth)=>hoodIds.filter(id=>lockOf(home,id,g).open);
