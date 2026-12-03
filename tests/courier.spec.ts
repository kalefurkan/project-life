import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

import {certify,grow} from './support';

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
  await page.getByRole('button',{name:'Alışveriş'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Kurye siparişleri'}).click();
  await dialog.getByRole('button',{name:'Paketi al'}).click();
  await expect(dialog.getByText('Çınar Parkı girişi',{exact:true})).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Paketi teslim et'})).toBeDisabled();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:/Dışarı çık/}).click();
  await expect(page.getByRole('button',{name:'Kurye rotası'})).toBeVisible();

  await page.reload();
  await expect(page.getByText('Paket teslimatı')).toBeVisible();
  await page.getByRole('button',{name:'Kurye rotası'}).click();
  await dialog.getByRole('button',{name:'Motosikletle git'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-riding','true');
  await expect(page.getByRole('button',{name:'Teslimat noktası'})).toBeVisible({timeout:20000});
  await page.screenshot({path:info.outputPath('motorcycle.png')});
  await page.getByRole('button',{name:'Teslimat noktası'}).click();
  await expect(dialog.getByRole('button',{name:'Paketi teslim et'})).toBeDisabled();
  await dialog.getByRole('button',{name:'Motosikletten in'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-riding','false');
  await dialog.getByRole('button',{name:'Paketi teslim et'}).click({timeout:10000});
  await expect(dialog.getByRole('status')).toContainText('₺ 24 · +12 XP');
  await expect(dialog.getByLabel('Kurye deneyimi')).toHaveText('12 XP');
  await expect(page.getByLabel('274 oyun parası')).toBeVisible();
  await expect(page.getByRole('meter',{name:'Enerji',exact:true})).toHaveAttribute('value',/^7[89]$/); // a minute of play may take one more point  // Client prediction and the server's simulation agreed for the whole flow.
  const net=await page.evaluate(()=>(window as unknown as {__moveNet:{corrections:number;acks:number}}).__moveNet);
  expect(net.acks).toBeGreaterThan(20);
  expect(net.corrections).toBe(0);
});
