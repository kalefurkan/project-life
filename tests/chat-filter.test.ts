import {expect,test} from 'vitest';
import {chatProblem,tidyChat} from '../packages/game-config/src/index';

test('personal data is refused however it is written',()=>{
  for(const line of ['0532 123 45 67','beni ara: (532) 123-45-67','sıfır beş üç iki bir iki üç','ayse@ornek.com','ayse (at) ornek nokta com',
    '@ayse_kaya','Instagram: aysekaya','INSTAGRAMDAN yaz','WhatsApp var mı','www.ornek.net','https://x','ornek nokta com','ornek.com.tr'])
    expect(chatProblem(tidyChat(line)),line).toBeTruthy();
});
test('ordinary talk passes',()=>{
  for(const line of ['Merhaba!','Saat 14.30 gibi kafede buluşalım.','Araba 1.500.000 lira mı?','Bir iki dakikaya geliyorum.','Tamam. Meydanda ol.','3 elma, 5 armut aldım','Instant kahve içtim'])
    expect(chatProblem(tidyChat(line)),line).toBeUndefined();
});
test('length, emptiness and invisible characters',()=>{
  expect(chatProblem(tidyChat('   '))).toBeTruthy();
  expect(chatProblem('a'.repeat(201))).toBeTruthy();
  expect(tidyChat('05\u200b32\n  merhaba')).toBe('0532 merhaba');
});
