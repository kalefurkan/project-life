/** §39: firsts a character is remembered for. The server decides from what is already recorded; nothing is paid for them. */
export const achievements={
  first_pay:{name:'İlk kazanç',about:'Bir işten ilk ödemeni al.'},
  first_friend:{name:'İlk arkadaş',about:'Bir arkadaşlık kur.'},
  first_help:{name:'İyi komşu',about:'Bir NPC isteğini tamamla.'},
  first_diploma:{name:'Belge sahibi',about:'Bir diploma ya da sertifika al.'},
  first_vehicle:{name:'İlk araç',about:'Bir araç satın al.'},
  first_home:{name:'Mülk sahibi',about:'Bir mülk edin.'},
  first_company:{name:'Girişimci',about:'Bir şirket kur.'},
  saver:{name:'Birikimci',about:'Cüzdan ve bankada toplam ₺ 1.000 biriktir.'},
} as const;
export type AchievementId=keyof typeof achievements;
export const savingsGoalMinor=100_000;
