import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {homeDoorOf,zoneIds} from '../packages/world-system/src/index';
import type {HoodZone} from '../packages/shared/src/index';
import {credit,place,unlock} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

const write={'X-Life-Request':'1'};
const letters=()=>Array.from({length:6},()=>String.fromCharCode(97+Math.floor(Math.random()*26))).join('');
async function join(page:Page,name:string) {
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Home-browser-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
  await page.request.get('/api/life');
  return {cookie:(await page.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0]};
}

// §31: owners, tenants and invited guests walk into a home through the housing door; nobody else does.
test('a home is entered through the housing door by its owner and guests, not by strangers',async({page,browser},info)=>{
  test.skip(info.project.name!=='desktop','one browser is enough for the rules');
  test.setTimeout(180000);
  // A random old-city neighbourhood, so reruns find a flat the city still owns.
  const hoods=(zoneIds as HoodZone[]).filter(id=>!id.startsWith('g_'));
  const hood=hoods[Math.floor(Math.random()*hoods.length)], id=`${hood}:apartment:1`, door=homeDoorOf(hood,id)!;
  const owner=await join(page,`Ev Sahibi ${letters()}`);
  await credit(owner,400_000);
  expect((await page.request.post('/api/life/action',{headers:write,data:{requestId:randomUUID(),kind:'deposit',amountMinor:400_000}})).status()).toBe(200);
  expect((await page.request.post('/api/property/action',{headers:write,data:{kind:'buy',id}})).status()).toBe(200);
  for(const item of ['bed','sofa','kitchen_set'])
    expect((await page.request.post('/api/property/action',{headers:write,data:{kind:'furnish',id,item}})).status()).toBe(200);

  const guestContext=await browser.newContext(), guestPage=await guestContext.newPage();
  const guestName=`Misafir ${letters()}`, guest=await join(guestPage,guestName);
  const invited=await page.request.post('/api/property/action',{headers:write,data:{kind:'invite',id,name:guestName}});
  expect(invited.status()).toBe(200);
  expect(((await invited.json()) as {owned:{id:string;guests:string[]}[]}).owned.find(item=>item.id===id)?.guests).toEqual([guestName]);

  // A stranger standing at the same door is turned away by the server.
  const strangerContext=await browser.newContext(), strangerPage=await strangerContext.newPage();
  const stranger=await join(strangerPage,`Yabanci ${letters()}`);
  await unlock(stranger,hood);await place(stranger,{zone:hood,...door});
  const refused=await strangerPage.request.post('/api/presence/portal',{headers:write,data:{sequence:9,zone:hood,x:door.x,z:door.z,way:{kind:'enter',room:'apartment',place:id}}});
  expect(await refused.json()).toMatchObject({accepted:false,reason:'HOME_CLOSED',zone:hood});
  await strangerContext.close();

  for(const [who,at,label] of [[owner,page,/Evime gir/],[guest,guestPage,/evine gir/]] as const) {
    await unlock(who,hood);await place(who,{zone:hood,...door});
    await at.goto('/');
    await at.getByRole('button',{name:label}).click({timeout:30000});
    await expect(at.locator('main')).toHaveAttribute('data-zone','apartment',{timeout:15000});
  }
  // Both stand in the same flat and see each other.
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {__lifeWorld?:{scene:{getObjectByName(name:string):unknown}}}).__lifeWorld?.scene&&document.body.innerText),{timeout:15000}).toContain(guestName);
  await page.screenshot({path:info.outputPath('home.png')});
  await expect(page.locator('.location')).toContainText('Daire');

  // The owner rearranges: the first piece moves one step and turns; the wall gets a new colour.
  type Inside={pieces:{slot:string;item:string;x:number;z:number;rot:number}[];wall:number};
  const inside=async(at:Page)=>(await (await at.request.get('/api/property/home?id='+encodeURIComponent(id))).json()) as Inside;
  const before=await inside(page);
  expect(before.pieces.map(piece=>piece.item).sort()).toEqual(['bed','kitchen_set','sofa']);
  await page.getByRole('button',{name:'Evi düzenle'}).click();
  const editor=page.getByRole('complementary',{name:'Ev düzeni'});
  const first=before.pieces[0];
  for(const arrow of ['Yukarı taşı','Aşağı taşı','Sola taşı','Sağa taşı']) {
    await editor.getByRole('button',{name:arrow}).click();
    await expect(editor.getByRole('button',{name:arrow})).toBeEnabled();
  }
  await editor.getByRole('button',{name:'Döndür'}).click();
  await expect.poll(async()=>(await inside(page)).pieces.find(piece=>piece.slot===first.slot)?.rot,{timeout:10000}).not.toBe(first.rot);
  await editor.getByLabel('Duvar rengi').selectOption({label:'Buz mavisi'});
  await expect(editor.getByText('Duvarlar boyandı.')).toBeVisible({timeout:10000});
  expect((await inside(page)).wall).toBe(3);
  // A guest sees the same room but may not move anything.
  expect((await inside(guestPage)).pieces).toEqual((await inside(page)).pieces);
  expect((await guestPage.request.post('/api/property/action',{headers:write,data:{kind:'arrange',id,slot:first.slot,x:0,z:0,rot:0}})).status()).toBe(409);
  await page.screenshot({path:info.outputPath('arranged.png')});
  await editor.getByRole('button',{name:'Bitti'}).click();

  // Sitting: refused away from a seat, then the owner walks to the sofa and sits down for a moment.
  const away=await page.request.post('/api/life/activity',{headers:write,data:{kind:'start',activity:'sit'}});
  expect(away.status()).toBe(409);
  await page.getByRole('button',{name:'Otur'}).first().click();
  await expect.poll(async()=>((await (await page.request.get('/api/life')).json()) as {activity:{kind:string}|null}).activity?.kind,{timeout:20000}).toBe('sit');
  await page.waitForTimeout(1500);
  await page.screenshot({path:info.outputPath('sitting.png')});
  await expect.poll(async()=>((await (await page.request.get('/api/life')).json()) as {activity:{kind:string}|null}).activity,{timeout:20000}).toBeNull();
  // Out through the same door, back in the neighbourhood the flat belongs to.
  await page.getByRole('button',{name:'Dışarı çık'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-zone',hood,{timeout:15000});
  await guestContext.close();
});

// §31: the office and the lodging desk have a seat too; on a phone the same "Otur" button is there.
test('the office chair offers to sit',async({page},info)=>{
  test.setTimeout(120000);
  await join(page,`Ofis ${letters()}`).then(headers=>place(headers,{zone:'office',x:0,z:-.35}));
  await page.goto('/');
  await page.getByRole('button',{name:'Otur'}).first().click({timeout:30000});
  await expect(page.getByRole('progressbar',{name:'Otur'})).toBeVisible({timeout:15000});
  await page.screenshot({path:info.outputPath('office-sit.png')});
});
