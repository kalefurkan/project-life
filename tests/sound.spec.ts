import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {doorsOf} from '../packages/world-system/src/index';
import {place,menu} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

// §44: a headless browser has no speaker, so the page records which sounds it has played.
test('sounds follow what the player does, and their levels are remembered',async({page},info)=>{
  const write={'X-Life-Request':'1'}, errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Sound-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ses Deneyen',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await place(headers,{zone:'district',x:-4,z:1});
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  const heard=()=>page.evaluate(()=>document.documentElement.dataset.sound??'');
  expect(await heard()).toBe('');

  await menu(page,'Ayarlar');
  for(const cue of ['ui','ambience','music']) await expect.poll(heard,{timeout:15_000}).toContain(cue);
  // Every category has its own slider.
  await expect(page.getByRole('slider')).toHaveCount(8);
  const music=page.getByRole('slider',{name:'Ortam müziği sesi'});
  await expect(music).toHaveValue('30');
  await music.fill('0');
  await page.getByRole('slider',{name:'Arayüz sesi'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('ses.png')});
  await page.keyboard.press('Escape');

  // One tap silences the game, and it stays so.
  await page.getByRole('button',{name:'Sesi kapat'}).click();
  await expect(page.getByRole('button',{name:'Sesi aç'})).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:info.outputPath('mute.png')});
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  await page.getByRole('button',{name:'Sesi aç'}).click();

  await expect(page.locator('.loading')).toHaveCount(0,{timeout:30_000});
  await page.keyboard.down('KeyS');await page.waitForTimeout(1500);await page.keyboard.up('KeyS');
  await expect.poll(heard).toContain('step');

  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  await menu(page,'Ayarlar');
  await expect(music).toHaveValue('0');
  await page.keyboard.press('Escape');

  // Through a door and out onto a shop floor.
  await page.goto('about:blank');await page.waitForTimeout(1500);
  await place(headers,{zone:'district',...doorsOf('district').find(door=>door.room==='market')!.at});
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  await page.getByRole('button',{name:/içeri gir|markete gir|^market/i}).first().click({timeout:30_000});
  await expect(page.locator('main')).toHaveAttribute('data-zone','market',{timeout:20_000});
  await expect.poll(heard).toContain('doorGlass');
  await expect.poll(heard,{timeout:30_000}).toContain('scan');
  expect(errors).toEqual([]);
});

test('in a rainy spell the rain bed is heard outdoors',async({page})=>{
  const write={'X-Life-Request':'1'};
  // The same clock rule as the game's weather: find a slot that is wet and put the page's clock in its middle.
  const wet=(n:number)=>{const h=Math.imul(n^0x9e3779b9,0x85ebca6b)>>>0;return ((h^(h>>>13))>>>0)%5===0;};
  let slot=Math.floor(Date.now()/1_200_000);while(!wet(slot)) slot++;
  const shift=slot*1_200_000+600_000-Date.now();
  await page.addInitScript(offset=>{const real=Date.now.bind(Date);Date.now=()=>real()+offset;},shift);
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Rain-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Yağmur Dinleyen',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await place(headers,{zone:'district',x:-4,z:1});
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  await page.keyboard.press('Space');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.dataset.sound??''),{timeout:30_000}).toContain('rain');
});
