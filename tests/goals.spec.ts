import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test('the goals are listed in the phone notices', async({page})=>{
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Goals-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Hedef Bakan',outfit:'sage'}})).status()).toBe(201);
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  const dialog=page.getByRole('dialog');
  await page.getByRole('button',{name:'Telefon',exact:true}).click();
  await dialog.locator('.phone-home').getByRole('button',{name:'Bildirimler',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Günlük hedefler'})).toBeVisible();
  await expect(page.getByRole('list',{name:'Günlük hedefler'}).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('list',{name:'Haftalık hedefler'}).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('heading',{name:/Başarımlar \d+\/21/})).toBeVisible();
});
