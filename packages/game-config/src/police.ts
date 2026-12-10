import type {Mini} from './shifts.ts';

/** §25 NPC incidents. Each neighbourhood has a few in every time slot; an officer on duty claims one, solves it on the spot and files a report. */
export const incidentKinds={
  fight:{name:'Kavga',mini:'incident' as Mini,how:'Tarafları ayır, olayı çöz'},
  theft:{name:'Hırsızlık',mini:'incident' as Mini,how:'Tanıkları dinle, şüpheliyi bul'},
  lost:{name:'Kayıp eşya',mini:'count' as Mini,how:'Eşyayı tutanakla teslim al, karakola götür'},
} as const;
export type IncidentKind=keyof typeof incidentKinds;
export const policeRules={
  /** Open incidents per neighbourhood in one slot, and the slot length in real minutes. */
  perHood:2,slotMinutes:20,
  /** How close to the incident one must stand to claim and solve it (metres). */
  reach:4,
  xp:18,reviewXp:6,
  report:{min:10,max:280},
  lostItems:['Cüzdan','Anahtarlık','Telefon','Sırt çantası','Şemsiye','Gözlük'],
  owners:['Ayşe Hanım','Mehmet Bey','Zeynep Hanım','Ali Bey','Elif Hanım','Hasan Bey'],
};

/** Violations an officer may fine. Each needs evidence the server holds; amounts are fixed, never chosen by the officer. */
export const violations={
  business:{name:'Ruhsatsız iş yeri / vergi kaçağı',fineMinor:50_000,detain:false,how:'Şirketin sektör ruhsatı yok ya da vadesi geçmiş kurumlar veya emlak vergisi borcu var.'},
  disorder:{name:'Kamu düzenini bozma',fineMinor:15_000,detain:true,how:'Bir oyuncu, son 10 dakikada en az 5 mesajıyla rahatsız edildiğini şikâyet etti.'},
  trespass:{name:'İzinsiz mülke girme',fineMinor:20_000,detain:true,how:'Kişi şu an sahibi ya da kiracısı olmadığı bir arsanın içinde duruyor.'},
} as const;
export type ViolationKind=keyof typeof violations;
export const citationRules={
  /** Detention: one game hour (five real minutes), only together with a fine and only from Kıdemli polis up. */
  detainMs:5*60_000,
  /** The officer must stand this close to the person (metres); the same person cannot get the same fine twice a day. */
  reach:6,repeatMs:24*60*60_000,
  /** Harassment: messages heard from one sender within ten minutes before a complaint is accepted. */
  complaintMessages:5,
  appeal:{min:10,max:400},
  /** An appeal is open for three real days after the fine; a judge has one real day to decide, then the server does. */
  appealWindowMs:3*24*60*60_000,judgeWindowMs:24*60*60_000,
  decision:{min:10,max:400},
};
