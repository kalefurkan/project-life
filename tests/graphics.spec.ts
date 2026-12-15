import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {expect,test,type Page} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
test.setTimeout(4*60_000);

type World={frame():{calls:number;triangles:number;rendered:number;ratio:number;shadow:number}};
const stats=(page:Page)=>page.evaluate(()=>(window as unknown as {__lifeWorld:World}).__lifeWorld.frame());

async function open(page:Page,graphics:{quality:string;fps:number}) {
  await page.addInitScript(g=>localStorage.setItem('life.graphics',JSON.stringify(g)),graphics);
  await page.goto('/');
  await expect(page.locator('.loading')).toHaveCount(0,{timeout:60_000});
  await expect.poll(()=>page.evaluate(()=>Boolean((window as unknown as {__lifeWorld?:unknown}).__lifeWorld)),{timeout:30_000}).toBe(true);
  await page.waitForTimeout(1500);
}

test('every graphics level and frame rate applies, and a hidden app draws nothing',async({page,browser},info)=>{
  const write={'X-Life-Request':'1'}, rows:string[]=[];
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Graphics-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Grafik Ölçer',outfit:'sage'}})).status()).toBe(201);
  const shadow={low:512,medium:1024,high:2048}, ratio={low:1,medium:1.25,high:1.5};
  for(const quality of ['low','medium','high'] as const) for(const fps of [30,60]) {
    await page.goto('about:blank');await page.waitForTimeout(800);
    await open(page,{quality,fps});
    const before=await stats(page);
    await page.waitForTimeout(3000);
    const after=await stats(page);
    const rate=(after.rendered-before.rendered)/3;
    rows.push(`${quality.padEnd(7)} ${fps} FPS  ölçülen ${rate.toFixed(1).padStart(5)} kare/sn  ${String(after.calls).padStart(4)} çağrı ${String(after.triangles).padStart(8)} üçgen  çözünürlük ×${after.ratio.toFixed(2)}  gölge ${after.shadow}`);
    expect(after.shadow).toBe(shadow[quality]);
    expect(after.ratio).toBeLessThanOrEqual(ratio[quality]+1e-6);
    // Never above the cap (a headless software renderer may well be below it).
    expect(rate).toBeLessThanOrEqual(fps+3);
  }
  // Changing the level while playing rebuilds the shadow map without a reload.
  await page.evaluate(()=>{localStorage.setItem('life.graphics',JSON.stringify({quality:'high',fps:60}));window.dispatchEvent(new Event('life-graphics'));});
  await page.waitForTimeout(800);
  expect((await stats(page)).shadow).toBe(2048);
  // Background: no frames; foreground: drawing again.
  await page.evaluate(()=>window.dispatchEvent(new Event('life-background')));
  await page.waitForTimeout(300);
  const asleep=(await stats(page)).rendered;
  await page.waitForTimeout(1200);
  expect((await stats(page)).rendered).toBe(asleep);
  await page.evaluate(()=>window.dispatchEvent(new Event('life-foreground')));
  await page.waitForTimeout(1200);
  expect((await stats(page)).rendered).toBeGreaterThan(asleep);
  writeFileSync(info.outputPath('graphics.txt'),rows.join('\n')+'\n');
  console.log(`[${info.project.name}] başsız Chrome, yazılım çizimi\n`+rows.join('\n'));
  void browser;
});
