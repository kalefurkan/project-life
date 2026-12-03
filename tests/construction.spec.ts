import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {certify,grow} from './support';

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
  const site=page.getByRole('button',{name:'Şantiye',exact:true});
  await page.getByRole('button',{name:'Haritayı aç'}).click();
  await dialog.getByRole('button',{name:'Şantiyeye yürü'}).click();
  await site.click({timeout:25000});
  await dialog.getByRole('button',{name:'Şantiye işine başla'}).click();
  for(const [index,material] of ['Kereste','Tuğla','Çimento'].entries()) {
    await expect(dialog.getByText(material,{exact:true})).toBeVisible();
    await dialog.getByRole('button',{name:'Malzemeyi al'}).click();
    await expect(page.locator('main')).toHaveAttribute('data-carrying','true');
    await expect(dialog.getByRole('button',{name:'Malzemeyi yerleştir'})).toBeDisabled();
    if(index===0) {
      await page.reload();
      await expect(page.locator('main')).toHaveAttribute('data-carrying','true');
      await site.click();
      await expect(dialog.getByText('Kereste',{exact:true})).toBeVisible();
    }
    await dialog.getByRole('button',{name:'Yerleştirme alanına yürü'}).click();
    if(index===0) await page.screenshot({path:info.outputPath('material-carry.png')});
    await site.click();
    await dialog.getByRole('button',{name:'Malzemeyi yerleştir'}).click({timeout:22000});
    await expect(page.locator('main')).toHaveAttribute('data-carrying','false');
    if(index<2) {
      await expect(dialog.locator('progress')).toHaveAttribute('value',String(index+1));
      await dialog.getByRole('button',{name:'Depoya yürü'}).click();
      await site.click();
      await expect(dialog.getByRole('button',{name:'Malzemeyi al'})).toBeEnabled({timeout:20000});
    }
  }
  await expect(dialog.getByRole('status')).toContainText('₺ 36 · +18 XP');
  await expect(dialog.getByLabel('İnşaat deneyimi')).toHaveText('18 XP');
  await expect(page.getByLabel('286 oyun parası')).toBeVisible();  // Client prediction and the server's simulation agreed for the whole flow.
  const net=await page.evaluate(()=>(window as unknown as {__moveNet:{corrections:number;acks:number}}).__moveNet);
  expect(net.acks).toBeGreaterThan(20);
  expect(net.corrections).toBe(0);
});
