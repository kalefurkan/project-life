import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {expect,test,type Page} from '@playwright/test';
import {hoodIds} from '../packages/world-system/src/index';
import {place,unlock} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
test.setTimeout(15*60_000);

// §29 / docs/assets/PERFORMANCE_BUDGET.md: per neighbourhood view, desktop and mobile.
const budget={desktop:{calls:400,triangles:1_500_000},mobile:{calls:200,triangles:600_000}};
const firstDownload=3*1024*1024;

type World={zone:string;frame():{calls:number;triangles:number}};
const frame=(page:Page)=>page.evaluate(()=>(window as unknown as {__lifeWorld:World}).__lifeWorld.frame());
const zone=(page:Page)=>page.evaluate(()=>(window as unknown as {__lifeWorld?:World}).__lifeWorld?.zone);
/** The busiest of a few frames: traffic and NPCs move in and out of view. */
async function worst(page:Page) {
  let calls=0,triangles=0;
  for(let i=0;i<6;i++) {await page.waitForTimeout(250);const f=await frame(page);calls=Math.max(calls,f.calls);triangles=Math.max(triangles,f.triangles);}
  return {calls,triangles};
}

test('every neighbourhood view stays inside the draw call, triangle and download budget',async({page},info)=>{
  const profile=info.project.name==='mobile'?'mobile':'desktop', limit=budget[profile];
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Budget-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Bütçe Ölçer',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await unlock(headers,...hoodIds);
  // The browser keeps only 250 resource timings by default; a neighbourhood loads more models than that.
  await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
  const rows:string[]=[];
  for(const id of hoodIds) {
    // Leave first: the room keeps the last position while the page is open and would write it back.
    await page.goto('about:blank');await page.waitForTimeout(1500);
    await place(headers,{zone:id as never,x:0,z:0});
    await page.goto('/');
    await expect(page.locator('.loading')).toHaveCount(0,{timeout:60_000});
    await expect.poll(()=>zone(page),{timeout:30_000}).toBe(id);
    await page.waitForTimeout(1500);
    const f=await worst(page);
    // Models and textures fetched for this first view (the browser cache is per test, so the first hood is a cold load).
    // What the street needs before people are loaded (they wait for the first drawn frame on purpose).
    await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName('life-characters').length),{timeout:30_000}).toBe(1);
    const bytes=await page.evaluate(()=>{const cut=performance.getEntriesByName('life-characters')[0]!.startTime;return performance.getEntriesByType('resource').filter(e=>e.startTime<cut&&/\.(glb|webp|ktx2|png|jpg)/.test(e.name)).reduce((s,e)=>s+((e as PerformanceResourceTiming).decodedBodySize||0),0);});
    rows.push(`${id.padEnd(14)} ${String(f.calls).padStart(4)} çağrı ${String(f.triangles).padStart(8)} üçgen ${(bytes/1024).toFixed(0).padStart(6)} KB`);
    expect.soft(f.calls,`${id} draw calls`).toBeLessThanOrEqual(limit.calls);
    expect.soft(f.triangles,`${id} triangles`).toBeLessThanOrEqual(limit.triangles);
    expect.soft(bytes,`${id} first download`).toBeLessThanOrEqual(firstDownload);
  }
  writeFileSync(info.outputPath('budget.txt'),rows.join('\n')+'\n');
  console.log(`[${profile}]\n`+rows.join('\n'));
});
