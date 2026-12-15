import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {unlock} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

type World={zone:string;nextDoor?:string;memory():{geometries:number;textures:number};probe(at?:{x:number;z:number}):void};
const world=(page:Page)=>page.evaluate(()=>{const w=(window as unknown as {__lifeWorld:World}).__lifeWorld;return {zone:w.zone,nextDoor:w.nextDoor,...w.memory()};});
const probe=(page:Page,at?:{x:number;z:number})=>page.evaluate(at=>(window as unknown as {__lifeWorld:World}).__lifeWorld.probe(at),at);

// §27: the neighbourhood across a near border is drawn in full and let go again; going back and forth must not pile up memory.
test('a neighbour is drawn near the border and freed again without the memory growing',async({page})=>{
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'City-memory-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Sınır Gezen',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await unlock(headers,'ihlamur','n_kuleler','n_cumhuriyet');
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:40_000});
  await expect(page.locator('.loading')).toHaveCount(0,{timeout:40_000});
  await expect.poll(async()=>(await world(page)).zone).toBe('district');

  const middle={x:0,z:0}, near:[{x:number;z:number},string][]=[[{x:0,z:-36},'ihlamur'],[{x:45,z:0},'n_kuleler'],[{x:-45,z:0},'n_cumhuriyet']];
  // One warm-up round: the first visit builds shared materials and textures once.
  for(const [at,id] of near) {await probe(page,at);await expect.poll(async()=>(await world(page)).nextDoor).toBe(id);}
  await probe(page,middle);
  await expect.poll(async()=>(await world(page)).nextDoor).toBeUndefined();
  const base=await world(page);
  for(let round=0;round<4;round++) for(const [at,id] of near) {
    await probe(page,at);
    await expect.poll(async()=>(await world(page)).nextDoor).toBe(id);
    await probe(page,middle);
    await expect.poll(async()=>(await world(page)).nextDoor).toBeUndefined();
  }
  const after=await world(page);
  // Twelve loads and drops later the GPU holds what it held before. One neighbourhood alone holds dozens of geometries and
  // its sign texture, so a leak over twelve loads would add hundreds; the slack covers NPC props that come and go. Measured on 15 Dec 2026:
  // four rounds ended 17-23 above the start and eight rounds ended no higher (23), so the count wanders but does not grow.
  expect(after.geometries).toBeLessThanOrEqual(base.geometries+40);
  expect(after.textures).toBeLessThanOrEqual(base.textures);
  await probe(page);
});
