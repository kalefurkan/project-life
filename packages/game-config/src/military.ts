import type {Mini} from './shifts.ts';

/**
 * §26 military duties. The barracks posts a board of duties in every time slot (the same for everyone, derived from the
 * clock). A superior with the `assign` power hands them to soldiers on duty below them; a duty nobody assigned is free
 * for anyone on duty to take after a few minutes. Every duty is solved with a mini task at the barracks.
 */
export const militaryTaskKinds={
  training:{name:'Eğitim',mini:'map' as Mini,how:'Birliğe harita okuma eğitimi ver'},
  fitness:{name:'Fiziksel yeterlilik',mini:'path' as Mini,how:'Parkuru sırasıyla geç'},
  security:{name:'Tesis güvenliği',mini:'incident' as Mini,how:'Kapıdaki durumu çöz'},
  logistics:{name:'Lojistik',mini:'count' as Mini,how:'Depodaki malzemeyi say'},
  personnel:{name:'Personel yönetimi',mini:'report' as Mini,how:'Personel kaydını doldur'},
  organization:{name:'Organizasyon',mini:'project' as Mini,how:'Tören hazırlığını sıraya koy'},
  disaster:{name:'Afet yardımı',mini:'project' as Mini,how:'Yardım planını sıraya koy'},
  npc:{name:'Sivil yardım talebi',mini:'incident' as Mini,how:'Mahalleden gelen talebi karşıla'},
} as const;
export type MilitaryTaskKind=keyof typeof militaryTaskKinds;
export const militaryRules={
  /** Duties on the board in one slot, and the slot length in real minutes. */
  perSlot:6,slotMinutes:30,
  /** A duty nobody assigned may be taken by anyone on duty this many minutes into the slot. */
  freeAfterMinutes:5,
  xp:16,assignXp:4,
};
/** Who stands above whom: any officer above any NCO, any NCO above the enlisted, and inside a ladder the higher title. */
export const seniority=(track:string|null,rank:number)=>({officer:200,nco:100,enlisted:0}[track??'officer']??0)+rank;
/**
 * §26 leaving the army. A colonel who has served long enough may retire at any age with a better pension; every officer
 * who retires keeps the title "Emekli subay" and may start a security profession without its papers, one title up.
 */
export const militaryRetirement={colonelRank:6,colonelTasks:60,pensionFactor:2,title:'Emekli subay',civilian:['security','safety'],startRank:1};
