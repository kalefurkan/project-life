import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {portals} from '../packages/world-system/src/index';
import {place,hud} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

// §30: a character hidden behind a building is drawn as a silhouette over it.
test('the character behind a building shows through as a silhouette',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Camera-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Kamera Deneyen',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  // Just north of Kamu Yönetimi (x 37, z 13, 11 × 11, 7 m high): the camera looks from the south-east, so the building
  // stands between them.
  await place(headers,{zone:'district',x:37,z:6.6});
  await page.goto('/');
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {__lifeWorld?:{zone:string}}).__lifeWorld?.zone),{timeout:30000}).toBe('district');
  const ghosts=()=>page.evaluate(()=>{let n=0;(window as unknown as {__lifeWorld?:{scene:{traverse(f:(o:{name:string})=>void):void}}}).__lifeWorld?.scene.traverse(o=>{if(o.name==='ghost') n++;});return n;});
  await expect.poll(ghosts,{timeout:30000}).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  await page.screenshot({path:info.outputPath('behind.png')});
  // The silhouette must really be on the screen, not only exist in the scene: count teal pixels just under the name tag
  // (the tag itself is excluded by starting below it).
  const tag=(await page.locator('.avatar-tag').first().boundingBox())!;
  const shot=(await page.screenshot({clip:{x:tag.x-20,y:tag.y+tag.height+3,width:tag.width+40,height:70}})).toString('base64');
  const teal=await page.evaluate(async(data)=>{
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob());
    const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
    const context=canvas.getContext('2d')!;context.drawImage(bitmap,0,0);
    const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;let n=0;
    for(let i=0;i<pixels.length;i+=4) if(pixels[i+1]-pixels[i]>70&&pixels[i+2]-pixels[i]>60) n++;
    return n;
  },shot);
  expect(teal).toBeGreaterThan(40);
  // In the open the character is drawn in its own colours.
  await page.goto('about:blank');await page.waitForTimeout(1500);
  await place(headers,{zone:'district',x:-4,z:1});
  await page.goto('/');
  await expect.poll(ghosts,{timeout:30000}).toBeGreaterThan(0);
  await hud(page,'Kamera');
  for(let i=0;i<4;i++) await page.getByRole('button',{name:'Yakınlaştır'}).click();
  await page.waitForTimeout(1500);
  await page.screenshot({path:info.outputPath('open.png')});
});

// §30: on a phone the Etkileşim button does what E does on a keyboard.
test('the touch interaction button goes in at the nearest door',async({page},info)=>{
  test.skip(info.project.name!=='mobile','touch controls');
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Camera-test-5'}});
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Dokunan Oyuncu',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await place(headers,{zone:'district',...portals.market.outside});
  await page.goto('/');
  const button=page.getByRole('button',{name:'Etkileşim'});
  await expect(button).toBeEnabled({timeout:30000});
  await button.tap();
  await expect(page.locator('main')).toHaveAttribute('data-zone','market',{timeout:15000});
});
