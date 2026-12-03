import type {SkillId,SkillWeights,Trade} from './index.ts';

/** Where lessons are held. Each place is a building with its own classroom. */
export type CampusId='school'|'university'|'police'|'jobs';
export const campuses:Record<CampusId,{name:string;room:string}>={
  school:{name:'Okul',room:'Çınar Okulu'},
  university:{name:'Üniversite',room:'Çınar Üniversitesi'},
  police:{name:'Polis Merkezi',room:'Polis Merkezi · Akademi'},
  jobs:{name:'İş Bulma Merkezi',room:'İş Bulma Merkezi · Kurslar'},
};
export const institutions={
  high:{name:'Lise',campus:'school'},
  vocational:{name:'Meslek lisesi',campus:'school'},
  university:{name:'Üniversite',campus:'university'},
  trades:{name:'Mesleki eğitim merkezi',campus:'jobs'},
  driving:{name:'Sürücü kursu',campus:'jobs'},
  police:{name:'Polis akademisi',campus:'police'},
  military:{name:'Askerî akademi',campus:'police'},
  management:{name:'Yönetim akademisi',campus:'university'},
  language:{name:'Dil kursu',campus:'school'},
  technical:{name:'Teknik eğitim merkezi',campus:'jobs'},
  safety:{name:'İş güvenliği eğitim merkezi',campus:'jobs'},
} as const satisfies Record<string,{name:string;campus:CampusId}>;
export type InstitutionId=keyof typeof institutions;

export type DocumentKind='diploma'|'certificate'|'licence';
export const documentKinds:Record<DocumentKind,string>={diploma:'Diploma',certificate:'Sertifika',licence:'Lisans'};
/** `anyOf` is a list of groups; one document of every group is enough. */
export type Requirement={anyOf?:string[][];experience?:Partial<Record<Trade,number>>};
export type Course={
  name:string;institution:InstitutionId;document:{kind:DocumentKind;name:string};
  minAge:number;needs:Requirement;feeMinor:number;
  lessons:number;perDay:number;gains:SkillWeights;
};
/** A finished course stores its own id as the document. */
const lise=[['high_school','vocational_school']];
export const courses:Record<string,Course>={
  high_school:{name:'Lise eğitimi',institution:'high',document:{kind:'diploma',name:'Lise diploması'},minAge:16,needs:{},feeMinor:0,lessons:8,perDay:4,gains:{intelligence:36,problem:24,communication:24}},
  vocational_school:{name:'Meslek lisesi eğitimi',institution:'vocational',document:{kind:'diploma',name:'Meslek lisesi diploması'},minAge:16,needs:{},feeMinor:0,lessons:8,perDay:4,gains:{technical:36,handcraft:36,problem:12}},
  uni_business:{name:'İşletme bölümü',institution:'university',document:{kind:'diploma',name:'İşletme diploması'},minAge:18,needs:{anyOf:lise},feeMinor:12000,lessons:12,perDay:4,gains:{finance:48,management:48,trade:24}},
  uni_engineering:{name:'Mühendislik bölümü',institution:'university',document:{kind:'diploma',name:'Mühendislik diploması'},minAge:18,needs:{anyOf:lise},feeMinor:12000,lessons:12,perDay:4,gains:{technical:48,building:36,problem:36}},
  uni_architecture:{name:'Mimarlık bölümü',institution:'university',document:{kind:'diploma',name:'Mimarlık diploması'},minAge:18,needs:{anyOf:lise},feeMinor:12000,lessons:12,perDay:4,gains:{creativity:48,building:48}},
  uni_computer:{name:'Bilgisayar bölümü',institution:'university',document:{kind:'diploma',name:'Bilgisayar diploması'},minAge:18,needs:{anyOf:lise},feeMinor:12000,lessons:12,perDay:4,gains:{computer:60,problem:36,intelligence:24}},
  uni_law:{name:'Hukuk bölümü',institution:'university',document:{kind:'diploma',name:'Hukuk diploması'},minAge:18,needs:{anyOf:lise},feeMinor:12000,lessons:12,perDay:4,gains:{law:60,persuasion:36,politics:24}},
  uni_medicine:{name:'Tıp ve sağlık bölümü',institution:'university',document:{kind:'diploma',name:'Sağlık bilimleri diploması'},minAge:18,needs:{anyOf:lise},feeMinor:16000,lessons:16,perDay:4,gains:{medicine:72,intelligence:36}},
  uni_teaching:{name:'Öğretmenlik bölümü',institution:'university',document:{kind:'diploma',name:'Öğretmenlik diploması'},minAge:18,needs:{anyOf:lise},feeMinor:10000,lessons:12,perDay:4,gains:{communication:60,leadership:24,intelligence:24}},
  uni_public:{name:'Kamu yönetimi bölümü',institution:'university',document:{kind:'diploma',name:'Kamu yönetimi diploması'},minAge:18,needs:{anyOf:lise},feeMinor:10000,lessons:12,perDay:4,gains:{politics:60,law:24,management:24}},
  master_barber:{name:'Berber ustalığı',institution:'trades',document:{kind:'certificate',name:'Berber ustalık belgesi'},minAge:16,needs:{experience:{barber:42}},feeMinor:3000,lessons:4,perDay:4,gains:{handcraft:24,creativity:24}},
  service:{name:'Yiyecek ve hizmet eğitimi',institution:'trades',document:{kind:'certificate',name:'Hizmet ve hijyen sertifikası'},minAge:16,needs:{},feeMinor:2000,lessons:3,perDay:4,gains:{communication:18,handcraft:18}},
  driving_b:{name:'Motosiklet ve otomobil ehliyeti',institution:'driving',document:{kind:'licence',name:'Sürücü belgesi'},minAge:18,needs:{},feeMinor:5000,lessons:3,perDay:4,gains:{driving:24}},
  driving_c:{name:'Ağır vasıta ehliyeti',institution:'driving',document:{kind:'licence',name:'Ağır vasıta sürücü belgesi'},minAge:21,needs:{anyOf:[['driving_b']],experience:{courier:36}},feeMinor:8000,lessons:4,perDay:4,gains:{driving:36,technical:12}},
  police:{name:'Polislik eğitimi',institution:'police',document:{kind:'licence',name:'Polis akademisi lisansı'},minAge:18,needs:{anyOf:lise},feeMinor:0,lessons:8,perDay:4,gains:{law:36,strength:24,stamina:24,communication:12}},
  military:{name:'Subaylık eğitimi',institution:'military',document:{kind:'licence',name:'Askerî akademi lisansı'},minAge:18,needs:{anyOf:lise},feeMinor:0,lessons:8,perDay:4,gains:{military:60,strength:24,leadership:24}},
  management:{name:'Yöneticilik programı',institution:'management',document:{kind:'certificate',name:'Yöneticilik sertifikası'},minAge:21,needs:{anyOf:lise},feeMinor:9000,lessons:6,perDay:4,gains:{management:48,leadership:48}},
  english:{name:'İngilizce kursu',institution:'language',document:{kind:'certificate',name:'İngilizce sertifikası'},minAge:16,needs:{},feeMinor:4000,lessons:6,perDay:4,gains:{communication:36,persuasion:24}},
  tech_electric:{name:'Elektrik ve tesisat',institution:'technical',document:{kind:'certificate',name:'Elektrik ve tesisat sertifikası'},minAge:16,needs:{},feeMinor:4000,lessons:5,perDay:4,gains:{technical:36,handcraft:18}},
  tech_auto:{name:'Motor ve makine bakımı',institution:'technical',document:{kind:'certificate',name:'Motor ve makine sertifikası'},minAge:16,needs:{},feeMinor:4000,lessons:5,perDay:4,gains:{technical:36,problem:18}},
  tech_building:{name:'Yapı teknikleri',institution:'technical',document:{kind:'certificate',name:'Yapı teknikleri sertifikası'},minAge:18,needs:{anyOf:[['safety']],experience:{construction:36}},feeMinor:4000,lessons:5,perDay:4,gains:{building:36,technical:18}},
  safety:{name:'Temel iş güvenliği',institution:'safety',document:{kind:'certificate',name:'İş güvenliği sertifikası'},minAge:16,needs:{},feeMinor:2500,lessons:2,perDay:4,gains:{building:6,medicine:6}},
  safety_expert:{name:'İş güvenliği uzmanlığı',institution:'safety',document:{kind:'licence',name:'İş güvenliği uzmanı lisansı'},minAge:21,needs:{anyOf:[['safety'],['uni_engineering','tech_building']]},feeMinor:8000,lessons:6,perDay:4,gains:{law:24,technical:24,building:24}},
};
/**
 * Pace: one lesson takes `lessonSeconds`, and one game day (2 real hours) holds at most `perDay` lessons of a course.
 * A driving licence is ready in minutes, a high school diploma takes two game days and a medical degree four.
 */
export const educationRules={lessonSeconds:20,energy:6,passMark:3,examQuestions:4,studyLimitWithDocument:5};

/** Every document a character can own, with its Turkish name. */
export const documentNames:Record<string,string>={basic:'Temel eğitim',apprentice_market:'Market çıraklığı belgesi',apprentice_barber:'Berber çıraklığı belgesi',apprentice_office:'Ofis çıraklığı belgesi',
  ...Object.fromEntries(Object.entries(courses).map(([id,course])=>[id,course.document.name]))};

export type Gate=Requirement&{name:string;by:'diploma'|'licence'|'certificate'|'experience'};
/** What must be shown before an existing job, title or post. The server checks every entry. */
export const jobGates={
  courier:{name:'Kurye',by:'licence',anyOf:[['driving_b']]},
  construction:{name:'Şantiye işçisi',by:'certificate',anyOf:[['safety']]},
} as Partial<Record<Trade,Gate>>;
export const titleGates={
  market:{2:{name:'Kıdemli market görevlisi',by:'experience',experience:{market:60}}},
  courier:{2:{name:'Kıdemli kurye',by:'experience',experience:{courier:72}}},
  barber:{2:{name:'Usta berber',by:'certificate',anyOf:[['master_barber']]}},
  office:{2:{name:'Kıdemli ofis çalışanı',by:'diploma',anyOf:[...lise]}},
  construction:{2:{name:'Ustabaşı',by:'certificate',anyOf:[['tech_building','vocational_school']]}},
} as Partial<Record<Trade,Record<number,Gate>>>;
export const directorGate:Gate={name:'Şirket direktörü',by:'diploma',anyOf:[['uni_business','management']]};
export const openGates:Gate[]=[...Object.values(jobGates),...Object.values(titleGates).flatMap(list=>Object.values(list)),directorGate];
/** Professions of the next sections. Their requirements are ready; the jobs themselves are not in the game yet. */
export const futureGates:Gate[]=[
  ['Garson, komi ve barista','certificate',[['service']]],['Aşçı ve fırıncı','certificate',[['service']]],
  ['Otel çalışanı ve resepsiyonist','certificate',[['english']]],
  ['Elektrikçi','certificate',[['tech_electric','vocational_school']]],['Su tesisatçısı','certificate',[['tech_electric','vocational_school']]],['Klima teknisyeni','certificate',[['tech_electric']]],
  ['Oto tamircisi ve lastikçi','certificate',[['tech_auto','vocational_school']]],['Makine operatörü','certificate',[['tech_auto'],['safety']]],['Kaynakçı','certificate',[['tech_auto','vocational_school'],['safety']]],
  ['Duvar, kalıp ve demir ustası','certificate',[['tech_building'],['safety']]],['Kepçe ve vinç operatörü','licence',[['driving_c'],['safety']]],['Şantiye şefi','diploma',[['uni_engineering','uni_architecture'],['safety']]],
  ['İnşaat mühendisi ve mühendis','diploma',[['uni_engineering']]],['Mimar','diploma',[['uni_architecture']]],['İş güvenliği uzmanı','licence',[['safety_expert']]],
  ['Yazılım geliştiricisi','diploma',[['uni_computer']]],['Muhasebeci, bankacı ve finans uzmanı','diploma',[['uni_business']]],
  ['Avukat, hâkim ve savcı','diploma',[['uni_law']]],['Doktor, hemşire ve eczacı','diploma',[['uni_medicine']]],['Öğretmen','diploma',[['uni_teaching']]],
  ['Taksi şoförü','licence',[['driving_b']]],['Otobüs ve kamyon şoförü','licence',[['driving_c']]],['Pilot ve gemi kaptanı','licence',[['uni_engineering'],['english']]],
  ['Memur ve belediye çalışanı','diploma',lise],['Kaymakam, vali ve kamu yöneticisi','diploma',[['uni_public','uni_law']]],
  ['Polis','licence',[['police']]],['Asker','licence',[['military']]],['Genel müdür','diploma',[['uni_business'],['management']]],
].map(([name,by,anyOf])=>({name,by,anyOf}) as Gate);
export const opens=(course:string,gates:Gate[])=>gates.filter(gate=>gate.anyOf?.some(group=>group.includes(course))).map(gate=>gate.name);

/** What is still missing, as short Turkish phrases. Empty means everything is there. */
export function missing(need:Requirement,documents:readonly string[],experience:Partial<Record<Trade,number>>) {
  const names:Record<Trade,string>={market:'Market',barber:'Berber',office:'Ofis',courier:'Kurye',construction:'İnşaat'};
  return [
    ...(need.anyOf??[]).filter(group=>!group.some(id=>documents.includes(id))).map(group=>group.map(id=>documentNames[id]).join(' veya ')),
    ...(Object.entries(need.experience??{}) as [Trade,number][]).filter(([trade,xp])=>(experience[trade]??0)<xp).map(([trade,xp])=>`${names[trade]} deneyimi ${xp} XP`),
  ];
}
/** Own study goes further in a skill once a finished course has taught it. */
export const studyLimit=(skill:SkillId,documents:readonly string[],base:number)=>
  documents.some(id=>courses[id]?.gains[skill])?educationRules.studyLimitWithDocument:base;
