import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

import {certify,grow,hud} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('the courier picks up a parcel, rides the motorcycle and delivers after dismounting',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{
    headers:write,data:{email:`${randomUUID()}@example.test`,password:'Courier-browser-test-5'},
  });
  expect(registration.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  const cookie=registration.headers()['set-cookie'].split(';')[0];
  await grow({cookie},2);
  await certify({cookie},'driving_b');
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  const canvas=page.locator('canvas');
  await expect(canvas).toHaveAttribute('data-market-door',/,/);
  const [x,y]=(await canvas.getAttribute('data-market-door'))!.split(',').map(Number);
  if(info.project.name==='mobile') await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.getByRole('button',{name:/Markete gir/}).click({timeout:20000});
  const checkout=page.locator('[data-spot=checkout]'), note=page.locator('.spot-note');
  await checkout.getByRole('button',{name:/^Kasa · /}).click();
  await page.getByRole('group',{name:'Kasa'}).getByRole('button',{name:'Paketi al'}).click({timeout:15000});
  await expect(note).toContainText('Paket sende',{timeout:10000});
  await page.getByRole('button',{name:/Dışarı çık/}).click();
  await expect(page.getByText('Paket teslimatı')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-zone','district',{timeout:15000});

  await page.reload();
  await expect(page.getByText('Çınar Parkı girişi')).toBeVisible();
  await page.getByRole('button',{name:'Motosikletle git'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-riding','true');
  await page.waitForTimeout(1200);
  await page.screenshot({path:info.outputPath('motorcycle.png')});
  await expect(page.locator('[data-spot=deliver][data-near=true]')).toBeVisible({timeout:20000});
  await page.getByRole('button',{name:'Paketi teslim et'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-riding','false');
  await expect(page.getByRole('progressbar',{name:'Paket teslim ediliyor'})).toBeVisible();
  await expect(note).toContainText('₺ 24 · +12 XP',{timeout:15000});
  await expect(page.getByLabel('274 oyun parası')).toBeVisible();
  await hud(page,'İhtiyaçlar');
  await expect(page.getByRole('meter',{name:'Enerji',exact:true})).toHaveAttribute('value',/^7[89]$/); // a minute of play may take one more point  // Client prediction and the server's simulation agreed for the whole flow.
  const net=await page.evaluate(()=>(window as unknown as {__moveNet:{corrections:number;acks:number}}).__moveNet);
  expect(net.acks).toBeGreaterThan(20);
  expect(net.corrections).toBe(0);
});
