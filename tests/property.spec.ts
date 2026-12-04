import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {credit} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('buy a property from the land registry and furnish it',async({page},info)=>{
  test.setTimeout(120000);
  const write={'X-Life-Request':'1'};
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Property-browser-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Tapu Deneme',outfit:'sage'}})).status()).toBe(201);
  await page.request.get('/api/life');
  const cookie=(await page.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0];
  await credit({cookie},900_000);
  expect((await page.request.post('/api/life/action',{headers:write,data:{requestId:randomUUID(),kind:'deposit',amountMinor:900_000}})).status()).toBe(200);
  // The test picks a neighbourhood at random so reruns find a property still owned by the city.
  const hoods=['Karaçam','Kömürtepe','Baraj','Göknar','Bağlar','Harmanlı','Bilgi Tepesi','Yeşilvadi','Demirköy','Ambarlı','Devre','Kuleler','Altınköprü','Zafer','Taşhan','Şifa','Yıldız','Işıklar','Perde','Martı','Kumsal','Yelken'];
  const hood=hoods[Math.floor(Math.random()*hoods.length)];
  await page.goto('/');
  await expect(page.getByLabel(/oyun parası/)).toBeVisible();
  await page.getByRole('button',{name:'Mülkler'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Mahalle').selectOption({label:hood});
  const list=dialog.getByRole('region',{name:'Satıştaki ve kiralık mülkler'});
  await list.getByRole('button',{name:/^Dükkân/}).click();
  const detail=dialog.getByRole('region',{name:'Mülk ayrıntısı'});
  await expect(detail).toContainText('Belediye');
  await detail.getByRole('button',{name:/öde ve satın al/}).click();
  await expect(dialog.getByText('Tapu senin adına geçti.')).toBeVisible({timeout:10000});
  await expect(dialog.getByRole('region',{name:'Mülklerim'})).toContainText('Dükkân');
  await detail.getByLabel('Mobilya').selectOption('counter');
  await detail.getByRole('button',{name:'Satın al ve yerleştir'}).click();
  await expect(detail).toContainText('Karşılama: Karşılama bankosu',{timeout:10000});
  await detail.getByLabel(/Günlük kira/).fill('20');
  await detail.getByRole('button',{name:'Kiraya ver'}).click();
  await expect(dialog.getByText('Mülk kiraya verildi.')).toBeVisible({timeout:10000});
  await detail.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('property.png')});
});
