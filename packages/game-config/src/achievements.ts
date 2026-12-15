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
  // §45: badges worked out from what is already recorded.
  work_10:{name:'Çalışkan',about:'On kez iş ödemesi al.'},
  career_up:{name:'Terfi',about:'Bir meslekte ilk rütbeni kazan.'},
  career_top:{name:'Usta',about:'Bir meslekte en üst rütbeye ulaş.'},
  diplomas_3:{name:'Öğrenci ruhu',about:'Üç diploma ya da sertifika topla.'},
  employer:{name:'İşveren',about:'Şirketinde bir çalışan çalıştır.'},
  builder:{name:'Yapı sahibi',about:'Bir inşaat projesini tamamlat.'},
  voter:{name:'Vatandaş',about:'Bir seçimde oy kullan.'},
  host:{name:'Ev sahibi',about:'Bir şehir etkinliği düzenle.'},
  guest:{name:'Davetli',about:'Bir şehir etkinliğine katıl.'},
  explorer:{name:'Kaşif',about:'Sekiz farklı yeri ziyaret et.'},
  collector:{name:'Kıyafet koleksiyoncusu',about:'Gardırobunda sekiz parça biriktir.'},
  landlord:{name:'Uzun vadeli yatırımcı',about:'Üç mülk edin.'},
  goals_10:{name:'Hedef avcısı',about:'On hedefin ödülünü al.'},
} as const;
export type AchievementId=keyof typeof achievements;
export const savingsGoalMinor=100_000;
