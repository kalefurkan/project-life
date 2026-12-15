import {hud} from './support';
import {expect,test,type Page} from '@playwright/test';

async function position(page:Page) {
  const main=page.locator('main');
  return {x:Number(await main.getAttribute('data-x')),z:Number(await main.getAttribute('data-z'))};
}
test('walk, enter and exit the market, and open the map',async({page},info)=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', route=>new URL(route.request().url()).hostname==='127.0.0.1' ? route.continue() : route.abort());
  await page.goto('/');
  await expect(page).toHaveTitle('Project Life');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content','#0f6b5a');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href',/^data:image\/svg\+xml,/);
  await expect(page.getByRole('status')).toHaveCount(0,{timeout:25000});
  await hud(page,'Harita');
  await expect(page.getByRole('button',{name:'Haritayı aç'})).toBeVisible();
  await page.screenshot({path:info.outputPath('district.png')});
  const fps=await page.locator('main').getAttribute('data-fps');
  console.log(`${info.project.name} first reported FPS: ${fps}`);
  const start=await position(page);
  if(info.project.name==='mobile') {
    const button=page.getByRole('button',{name:'Yukarı',exact:true});
    await expect(button).toBeVisible();
    const box=(await button.boundingBox())!;
    const session=await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
    await expect.poll(async()=>Math.abs((await position(page)).z-start.z)).toBeGreaterThan(.3);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else {
    await page.keyboard.down('w');
    await expect.poll(async()=>Math.abs((await position(page)).z-start.z)).toBeGreaterThan(.3);
    await page.keyboard.up('w');
  }
  // Project the market's approach point using the active Three.js camera.
  const target=async()=>page.locator('canvas').evaluate(canvas=>{
    const marker=canvas.dataset.marketDoor;
    return marker?.split(',').map(Number) ?? [];
  });
  const [x,y]=await target();
  expect(Number.isFinite(x)&&Number.isFinite(y)).toBe(true);
  if(info.project.name==='mobile') await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  const enter=page.getByRole('button',{name:/Markete gir/});
  await expect(enter).toBeEnabled({timeout:20000});
  if(info.project.name==='mobile') await enter.tap();
  else await page.keyboard.press('e');
  await expect(page.locator('main')).toHaveAttribute('data-zone','market');
  // On a narrow screen the mission card is folded away, so the text is only in the page there.
  if(info.project.name==='mobile') await expect(page.getByText('İlk ziyaret tamamlandı')).toBeAttached();
  else await expect(page.getByText('İlk ziyaret tamamlandı')).toBeVisible();
  await page.screenshot({path:info.outputPath('market.png')});
  await page.getByRole('button',{name:/Dışarı çık/}).click();
  await expect(page.locator('main')).toHaveAttribute('data-zone','district');
  await hud(page,'Harita');await page.getByRole('button',{name:'Haritayı aç'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button',{name:'Kapat',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});
