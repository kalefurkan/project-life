import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {partyNames,partyRules,skillLevelXp} from '../packages/game-config/src/index';
import {grow,teach,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('the State panel exposes the party founding form and persists the selected identity',async({page},info)=>{
  const name=partyNames[info.project.name==='mobile'?10:11];
  const headers={'X-Life-Request':'1'};
  const tag=randomUUID().slice(0,8).split('').map(char=>'abcdefghijklmnop'[parseInt(char,16)]).join('');
  const reg=await page.request.post('/api/register',{headers,data:{email:`${randomUUID()}@example.test`,password:'Party-browser-passphrase-5'}});
  expect(reg.status()).toBe(201);
  const created=await page.request.post('/api/character',{headers,data:{name:'Kurucu '+tag,outfit:'sage'}});
  expect(created.status()).toBe(201);
  const fixture={cookie:String(reg.headers()['set-cookie']).split(';')[0]};
  await grow(fixture,4);
  await teach(fixture,{politics:skillLevelXp(partyRules.politicsLevel)});
  try {
    await page.goto('/');
    await page.getByRole('button',{name:'Devlet',exact:true}).click();
    await page.getByRole('button',{name:'Partiler',exact:true}).click();
    await expect(page.getByText('Kuruluş girişimi başlat',{exact:true})).toBeVisible();
    await page.getByRole('combobox',{name:'Kurgusal parti adı',exact:true}).selectOption(name);
    await page.getByRole('combobox',{name:'Logo',exact:true}).selectOption('✦');
    await page.getByRole('combobox',{name:'Renk',exact:true}).selectOption('#663e78');
    await page.screenshot({path:info.outputPath('parti-kurulus-formu.png')});
    await page.getByRole('button',{name:'Girişimi başlat'}).click();
    await expect(page.getByRole('status').filter({hasText:'Kuruluş girişimi açıldı.'})).toBeVisible();
    await expect(page.getByText(`✦ ${name} · Başkan`)).toBeVisible();
    await page.getByRole('button',{name:'Kayıtları yenile'}).click();
    await expect(page.getByText(`✦ ${name} · Başkan`)).toBeVisible();
    await page.screenshot({path:info.outputPath('parti-girisimi.png')});
  } finally {
    await testDb().query('DELETE FROM parties WHERE name=$1',[name]);
  }
});
