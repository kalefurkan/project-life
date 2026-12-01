import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('the character stays where the server last saw it and cannot be teleported by a client',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Presence-browser-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  const corrections:string[]=[];
  page.on('console',message=>{if(message.text().includes('Sunucu konumu düzeltti')) corrections.push(message.text());});
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  const canvas=page.locator('canvas');
  await expect(canvas).toHaveAttribute('data-market-door',/,/);
  const [x,y]=(await canvas.getAttribute('data-market-door'))!.split(',').map(Number);
  if(info.project.name==='mobile') await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.getByRole('button',{name:/Markete gir/}).click({timeout:20000});
  const main=page.locator('main');
  await expect(main).toHaveAttribute('data-zone','market');

  // The server remembers the interior across a reload.
  await expect(async()=>{
    const saved=await (await page.request.get('/api/presence')).json();
    expect(saved).toMatchObject({zone:'market',accepted:true});
  }).toPass({timeout:10000});
  await page.reload();
  await expect(main).toHaveAttribute('data-zone','market',{timeout:20000});
  await page.getByRole('button',{name:/Dışarı çık/}).click();
  await expect(main).toHaveAttribute('data-zone','district');
  await expect(async()=>{
    expect(await (await page.request.get('/api/presence')).json()).toMatchObject({zone:'district',x:-11,z:-6.5});
  }).toPass({timeout:10000});

  // A forged HTTP position report is refused (the room owns the position while connected) and moves nothing.
  const saved=await (await page.request.get('/api/presence')).json();
  const forged=await page.request.post('/api/presence/move',{headers:write,data:{sequence:saved.sequence+50,zone:'district',x:8,z:2}});
  expect(await forged.json()).toMatchObject({accepted:false,reason:'ROOM',x:-11,z:-6.5});
  await page.reload();
  await expect(main).toHaveAttribute('data-zone','district',{timeout:20000});
  await expect(async()=>{
    expect(Number(await main.getAttribute('data-x'))).toBeCloseTo(-11,0);
    expect(Number(await main.getAttribute('data-z'))).toBeCloseTo(-6.5,0);
  }).toPass({timeout:10000});
  expect(corrections).toEqual([]);
  await page.screenshot({path:info.outputPath('after-reload.png')});
});
