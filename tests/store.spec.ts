import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {menu} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};

test('the test store credits stars and membership once per verified receipt',async({page},info)=>{
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Store-browser-test-3'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Mağaza Deneme',outfit:'sage'}})).status()).toBe(201);
  const purchase=(product:string,receipt:string)=>page.request.post('/api/premium/purchase',{headers:write,data:{product,receipt}});
  expect((await purchase('stars_100','made-up')).status()).toBe(400);
  const receipt='test-'+randomUUID();
  for(let i=0;i<2;i++) expect((await (await purchase('stars_100',receipt)).json()).balance).toBe(100);
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  await menu(page,'Premium mağaza');
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'300 yıldız satın al'}).click();
  await expect(dialog).toContainText('★ 400');
  await dialog.getByRole('button',{name:'Premium üyelik (30 gün) satın al'}).click();
  await expect(dialog).toContainText('tarihine kadar');
  await page.screenshot({path:info.outputPath('store.png')});
});
