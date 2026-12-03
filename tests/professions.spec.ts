import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {portals,workRooms,workplaces} from '../packages/world-system/src/index';
import {professions} from '../packages/game-config/src/index';
import {place} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
async function enter(page:import('@playwright/test').Page,at:Parameters<typeof place>[1]) {
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Work-browser-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await place(headers,at);
  page.on('pageerror',error=>{throw error;});
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-zone',at.zone);
  return headers;
}
test('a player applies for a job and does a duty in the world',async({page},info)=>{
  test.setTimeout(120000);
  const headers=await enter(page,{zone:'jobs',x:3.9,z:-3.6});
  await page.getByRole('button',{name:'Meslekler',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Temizlik görevlisi ayrıntıları'}).first().click();
  await expect(dialog.getByRole('region',{name:'Seçili meslek'})).toContainText('Temizlik tulumu');
  await page.screenshot({path:info.outputPath('catalogue.png')});
  await dialog.getByRole('button',{name:'Başvur ve işe gir'}).click();
  await expect(dialog.getByRole('region',{name:'Mesleğim'})).toContainText('Temizlik görevlisi adayı');
  await page.screenshot({path:info.outputPath('hired.png')});
  await page.goto('about:blank');
  await place(headers,{zone:'district',...workplaces.street.spots.square.stand});
  await page.goto('/');
  // Near any of the post's places the duty can be taken.
  const start=page.getByRole('button',{name:/^Göreve başla/});
  await expect(start).toBeVisible({timeout:20000});
  await start.click();
  await expect(page.getByText(/· 1\/3/).first()).toBeVisible({timeout:15000});
  await page.screenshot({path:info.outputPath('duty.png')});
  const state=async()=>(await page.request.get('/api/work')).json();
  let {duty}=await state();
  expect(duty.step).toBe(0);
  const steps=professions.cleaner.duties[duty.task].steps;
  for(const [i,step] of steps.entries()) {
    const spot=workplaces.street.spots[step.spot];
    // The walk between two places is not what this test looks at.
    await page.goto('about:blank');
    await place(headers,{zone:'district',...spot.stand});
    await page.goto('/');
    await page.getByRole('button',{name:step.label}).click({timeout:20000});
    await expect(page.getByRole('progressbar',{name:step.label})).toBeVisible();
    await page.waitForTimeout(1200);
    await page.screenshot({path:info.outputPath(`step${i}.png`)});
    await expect.poll(async()=>{duty=(await state()).duty;return duty?duty.step:steps.length;},{timeout:15000}).toBe(i+1);
  }
  await expect(page.getByText(/tamamlandı/).first()).toBeVisible();
  const after=await state();
  expect(after.today).toBe(1);
  expect(after.receipt.payMinor).toBeGreaterThan(0);
});
test('every outdoor work place is off the road',async({page},info)=>{
  test.setTimeout(120000);
  const headers=await enter(page,{zone:'district',x:-4,z:1});
  for(const [key,spot] of Object.entries(workplaces.street.spots)) {
    await page.goto('about:blank');
    await place(headers,{zone:'district',...spot.stand});
    await page.goto('/');
    await expect(page.getByText('SEN',{exact:true})).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({path:info.outputPath('street-'+key+'.png')});
  }
});
test('every work room can be entered and drawn',async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  const headers=await enter(page,{zone:'w_cafe',...portals.w_cafe.spawn});
  for(const zone of Object.keys(workRooms) as (keyof typeof workRooms)[]) {
    await page.goto('about:blank');
    await place(headers,{zone,x:0,z:workRooms[zone].edge.z-1.4});
    await page.goto('/');
    await expect(page.locator('main')).toHaveAttribute('data-zone',zone);
    await expect(page.getByText(workRooms[zone].name).first()).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({path:info.outputPath(zone+'.png')});
  }
  expect(errors).toEqual([]);
});
