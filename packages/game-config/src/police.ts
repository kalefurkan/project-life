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
