import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {place,unlock,hud} from './support';
import {gatesOf,hoodIds,hops,walkRoute} from '../packages/world-system/src/index';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function join(page:Page,name:string) {
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'City-browser-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
  return {cookie:String(registered.headers()['set-cookie']).split(';')[0]};
}
const spot=async(page:Page)=>page.locator('main').evaluate(e=>({zone:e.dataset.zone,x:Number(e.dataset.x),z:Number(e.dataset.z)}));
async function started(page:Page) {
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:40_000});
  await expect(page.locator('.loading')).toHaveCount(0,{timeout:40_000});
}

test('the whole city shows its borders, clouds over closed neighbourhoods, and the way back',async({page},info)=>{
  await join(page,'Kent Gezen');
  await started(page);
  await hud(page,'Kamera');await page.getByRole('button',{name:'Bütün kenti göster'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-far','true');
  await expect(page.locator('.hood-plate:not([hidden])')).toHaveCount(40,{timeout:15_000});
  await expect(page.locator('.hood-plate.locked')).toHaveCount(33);
  await expect(page.locator('.hood-plate.here')).toContainText('Buradasın');
  await page.screenshot({path:info.outputPath('city.png')});
  await hud(page,'Kamera');await page.getByRole('button',{name:'Karaktere dön'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-far','false');
  // A closed neighbourhood explains itself instead of letting anybody in.
  await hud(page,'Harita');await page.getByRole('button',{name:'Haritayı aç'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.locator('.city-grid button.locked').first().click();
  await expect(dialog.locator('.city-info')).toContainText('Açmak için');
  await expect(dialog.getByRole('button',{name:/^Taksi/})).toHaveCount(0);
});

test('open tasks, courses and jobs are listed under the starter tasks',async({page},info)=>{
  await join(page,'Fırsat Arayan');
  await started(page);
  const card=page.locator('.status-stack').getByRole('region',{name:'Açık görevler, eğitimler ve işler'});
  await expect(card).toHaveCount(0);
  await hud(page,'Sana açık olanlar');
  await expect(card.getByRole('button',{name:/Görev/})).toContainText('6');
  await card.getByRole('button',{name:/İş$/}).click();
  const list=info.project.name==='mobile'?page.getByRole('dialog'):card;
  if(info.project.name==='mobile') await list.getByRole('button',{name:/İş$/}).click();
  const row=list.getByRole('button',{name:'Markette raf düzenle: Yürü'});
  await expect(row).toBeVisible();
  const before=await spot(page);
  await row.click();
  await expect.poll(async()=>{const now=await spot(page);return Math.hypot(now.x-before.x,now.z-before.z);},{timeout:15_000}).toBeGreaterThan(1);
  await page.screenshot({path:info.outputPath('openings.png')});
});

test('touching the small map walks there',async({page})=>{
  await place(await join(page,'Harita Yürüyen'),{zone:'district',x:-4,z:1});
  await started(page);
  await hud(page,'Harita');
  const before=await spot(page), map=page.locator('.map-card svg.map'), box=(await map.boundingBox())!;
  await map.click({position:{x:box.width*.75,y:box.height*.5}});
  await expect.poll(async()=>{const now=await spot(page);return Math.hypot(now.x-before.x,now.z-before.z);},{timeout:15_000}).toBeGreaterThan(2);
  await hud(page,'Harita');await page.getByRole('button',{name:'Mini haritada bütün kent'}).click();
  await expect(page.locator('.map-card g[data-hood]')).toHaveCount(40);
});

test('a place in an open neighbourhood is walked to over the border',async({page})=>{
  test.setTimeout(150_000);
  const headers=await join(page,'Sınır Geçen'), to=gatesOf('district').map(g=>g.to).find(id=>hops('district',id)===1&&walkRoute('district',id)!.length===1)!;
  const gate=gatesOf('district').find(g=>g.to===to)!, inward=[[0,-6],[-6,0],[0,6],[6,0]][gate.side];
  await unlock(headers,to);
  await place(headers,{zone:'district',x:gate.at.x+inward[0],z:gate.at.z+inward[1]});
  await started(page);
  await hud(page,'Harita');await page.getByRole('button',{name:'Haritayı aç'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Bütün kent',exact:true}).click();
  const box=(await dialog.locator(`.city-sheet g[data-hood=${to}]`).boundingBox())!;
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  await expect(page.locator('main')).toHaveAttribute('data-zone',to,{timeout:40_000});
  const landed=await spot(page);
  await expect.poll(async()=>{const now=await spot(page);return Math.hypot(now.x-landed.x,now.z-landed.z);},{timeout:30_000}).toBeGreaterThan(5);
  expect(hoodIds).toContain(to);
});

test('a closed border does not let the character through',async({page})=>{
  const headers=await join(page,'Kapalı Sınır'), gate=gatesOf('district')[0];
  await place(headers,{zone:'district',...gate.at});
  await started(page);
  await page.getByRole('button',{name:/ kilitli$/}).first().click();
  await expect(page.getByText(/Kilitli ·/)).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-zone','district');
});
