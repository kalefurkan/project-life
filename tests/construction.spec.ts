import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {certify,grow,hud} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('carry three materials between the depot and the construction site',async({page},info)=>{
  test.setTimeout(90000);
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{headers:write,data:{
    email:`${randomUUID()}@example.test`,password:'Construction-browser-test-5',
  }});
  expect(registration.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  await certify({cookie:String(registration.headers()['set-cookie']).split(';')[0]},'safety');
  await grow({cookie:String(registration.headers()['set-cookie']).split(';')[0]},2);   // site work is for adults
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  const dialog=page.getByRole('dialog');
  await hud(page,'Harita');await page.getByRole('button',{name:'Haritayı aç'}).click();
  await dialog.getByRole('button',{name:'Şantiyeye yürü'}).click();
  const site=page.locator('[data-spot=site]'), note=page.locator('.spot-note');
  await site.getByRole('button',{name:'Şantiye işine başla'}).click({timeout:25000});
  for(const [index,material] of ['Kereste','Tuğla','Çimento'].entries()) {
    await expect(page.locator('[data-spot=depot]').getByText(material)).toBeVisible({timeout:15000});
    await page.getByRole('button',{name:'Malzemeyi al'}).click();
    if(index===0) {await page.waitForTimeout(700);await page.screenshot({path:info.outputPath('material-pick.png')});}
    await expect(page.locator('main')).toHaveAttribute('data-carrying','true',{timeout:25000});
    if(index===0) {
      await page.reload();
      await expect(page.locator('main')).toHaveAttribute('data-carrying','true');
    }
    await page.getByRole('button',{name:'Malzemeyi yerleştir'}).click();
    if(index===0) await page.screenshot({path:info.outputPath('material-carry.png')});
    await expect(page.getByRole('progressbar',{name:`${material} yerleştiriliyor`})).toBeVisible({timeout:25000});
    await expect(page.locator('main')).toHaveAttribute('data-carrying','false',{timeout:15000});
  }
  await expect(note).toContainText('₺ 36 · +18 XP');
  await expect(page.getByLabel('286 oyun parası')).toBeVisible();  // Client prediction and the server's simulation agreed for the whole flow.
  const net=await page.evaluate(()=>(window as unknown as {__moveNet:{corrections:number;acks:number}}).__moveNet);
  expect(net.acks).toBeGreaterThan(20);
  expect(net.corrections).toBe(0);
});
