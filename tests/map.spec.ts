import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {baseMap,emptyLayer,layerProblems,walkable,type MapItem} from '../packages/world-system/src/index';
import {testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};

/** The open spot nearest the square of the old city where a shop passes every check. */
function freeSpot():MapItem {
  const spots:{x:number;z:number}[]=[];
  for(let x=-24;x<=24;x++) for(let z=-22;z<=22;z++) spots.push({x,z});
  for(const at of spots.sort((a,b)=>Math.hypot(a.x+4,a.z-1)-Math.hypot(b.x+4,b.z-1))) {
    const item:MapItem={kind:'shop',...at,w:7,d:6,h:5,face:0,name:'Deneme Fırını'};
    if([...baseMap('district').items].some(o=>Math.abs(o.x-at.x)<(o.w+7)/2+1&&Math.abs(o.z-at.z)<(o.d+6)/2+1)||!walkable('district',at)) continue;
    if(!layerProblems('district',{...emptyLayer(),add:[item]}).length) return item;
  }
  throw new Error('no free spot');
}

test('a manager places a building on the plan, publishes it and takes it back',async({page},info)=>{
  test.setTimeout(90_000);
  const email=`${randomUUID()}@example.test`;
  expect((await page.request.post('/api/register',{headers:write,data:{email,password:'Map-browser-test-6'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Harita Ustası',outfit:'sage'}})).status()).toBeLessThan(410);
  await testDb().query("UPDATE users SET admin_role='content' WHERE email=$1",[email]);
  if(!(await page.request.get('/api/session').then(r=>r.json())).character)
    await page.request.post('/api/character',{headers:write,data:{name:'Harita '+[...randomUUID().slice(0,6)].map(c=>'abcdefghjklmnoprs'[parseInt(c,16)]).join(''),outfit:'sage'}});
  const item=freeSpot();
  await page.goto('/admin.html');
  await page.getByRole('button',{name:'Harita ve binalar'}).click();
  const editor=page.getByRole('region',{name:'Harita editörü'});
  await editor.getByRole('combobox',{name:'Araç',exact:true}).selectOption('building');
  await editor.getByRole('textbox',{name:'Ad',exact:true}).fill(item.name!);
  const plan=editor.getByRole('application',{name:'Harita planı'});
  await plan.scrollIntoViewIfNeeded();
  const screen=await plan.evaluate((svg,p)=>{const q=new DOMPoint(p.x,p.z).matrixTransform((svg as SVGSVGElement).getScreenCTM()!);return {x:q.x,y:q.y};},item);
  await page.mouse.click(screen.x,screen.y);
  const chosen=editor.getByRole('group',{name:'Seçili nesne'});
  for(const [label,value] of [['X',item.x],['Z',item.z],['En',item.w],['Derinlik',item.d]] as const) await chosen.getByLabel(label,{exact:true}).fill(String(value));
  await editor.getByRole('button',{name:'Denetle'}).click();
  await expect(editor.getByRole('status')).toHaveText('Sorun yok.');
  await page.screenshot({path:info.outputPath('editor.png'),fullPage:true});
  try {
    await editor.getByRole('button',{name:'Yayınla'}).click();
    await expect(editor.getByRole('status')).toHaveText('Yayınlandı.');
    const published=await (await page.request.get('/api/map')).json();
    expect(published.district.add[0].name).toBe(item.name);
    await page.goto('/');
    await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
    await page.waitForTimeout(4000);
    await page.screenshot({path:info.outputPath('oyunda.png')});
  } finally {
    expect((await page.request.post('/api/panel/map/district',{headers:write,data:{kind:'restore',version:0}})).status()).toBe(200);
  }
});
