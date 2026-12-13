import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {grow,menu,hud} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('starting conditions, quests, apprenticeship, clothes and age rights are usable from the profile',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Profile-browser-test-5'}});
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'rose'}})).status()).toBe(201);
  const cookie=String(registration.headers()['set-cookie']).split(';')[0];
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  const dialog=page.getByRole('dialog'), open=page.getByRole('button',{name:'Profil ve görevler'});
  await expect(page.getByLabel('Oyun saati')).toHaveAttribute('title',/Oyun günü \d+/);

  await page.evaluate(()=>fetch('/api/life/action',{method:'POST',headers:{'Content-Type':'application/json','X-Life-Request':'1'},
    body:JSON.stringify({requestId:crypto.randomUUID(),kind:'deposit',amountMinor:1000})}));
  await page.reload();
  await expect(page.getByLabel('240 oyun parası')).toBeVisible();
  await hud(page,'Görevler');await open.click();
  await expect(dialog.getByRole('button',{name:'İlk alışveriş ödülünü al'})).toBeDisabled();
  await dialog.getByRole('button',{name:'İlk birikim ödülünü al'}).click();
  await expect(page.getByLabel('245 oyun parası')).toBeVisible();
  await expect(dialog.getByText('Temel eğitim')).toBeVisible();
  await page.screenshot({path:info.outputPath('profile.png')});
  await dialog.getByRole('button',{name:'Berber çıraklığı'}).click();
  await expect(dialog.getByRole('region',{name:'Çıraklık'})).toContainText('0/5 görev');
  await expect(dialog.getByRole('list',{name:'Yaş hakları'})).toContainText('Şantiye işi · 18 yaşında açılır');
  await dialog.getByRole('button',{name:'Sade ceket giy'}).click();
  await expect(dialog.getByRole('button',{name:'Gül kurusu ceket giy'})).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();

  // Minors only talk nearby; the clothes and the choice survive a reload.
  await expect(page.locator('canvas')).toBeVisible();
  await menu(page,'Sohbet');
  await dialog.getByLabel('Kanal').selectOption('general');
  await expect(dialog.getByRole('button',{name:'Gönder'})).toBeDisabled();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await grow({cookie},44.5);
  await page.reload();
  await expect(page.getByRole('region',{name:'Karakter profili'})).toContainText('60 yaş');
  await hud(page,'Görevler');await open.click();
  await expect(dialog.getByRole('button',{name:'Gül kurusu ceket giy'})).toBeVisible();
  await dialog.getByRole('button',{name:'Emekli ol'}).click();
  await dialog.getByRole('button',{name:'Emekli maaşını al'}).click();
  await expect(page.getByLabel('255 oyun parası')).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Bugünkü maaş alındı'})).toBeDisabled();
  await page.screenshot({path:info.outputPath('retired.png')});
});
