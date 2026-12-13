import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {garages} from '../packages/world-system/src/index';
import {certify,place,choices} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'needs the test database');
// §32: a driver opens the doors, another player rides along and is set down again.
test('a passenger boards an open car, is carried, and gets out with the driver',async({page,browser},info)=>{
  test.setTimeout(150_000);
  const write={'x-life-request':'1'};
  const other=await browser.newContext(info.project.use);
  const rider=await other.newPage();
  const enter=async(who:Page,name:string,at:{x:number;z:number},licence:boolean)=>{
    expect((await who.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Rider-browser-test-8'}})).status()).toBe(201);
    expect((await who.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
    const cookie=(await who.context().cookies()).find(item=>item.value.length>20)!, headers={cookie:`${cookie.name}=${cookie.value}`};
    await place(headers,{zone:'district',...at});
    if(licence) await certify(headers,'driving_b');
    await who.goto('/');
    await expect(who.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  };
  const stand=garages[2].stand, main=page.locator('main'), riding=rider.locator('main');
  await enter(page,'Sürücü Ada',stand,true);
  await enter(rider,'Yolcu Can',stand,false);

  await choices(page,/Otoparkı · \d/);
  await page.getByRole('button',{name:/^Otomobil · ₺/}).click();
  await expect(main).toHaveAttribute('data-driving','true',{timeout:10_000});
  // Shut doors: nobody is offered a seat.
  await expect(rider.getByRole('button',{name:/yolcu olarak bin/})).toHaveCount(0);
  await page.getByRole('button',{name:'Yolcu al',exact:true}).click();
  await expect(page.getByRole('button',{name:'Yolcu almayı kapat (0/3)'})).toBeVisible({timeout:10_000});
  await rider.getByRole('button',{name:/yolcu olarak bin/}).click({timeout:15_000});
  await expect(riding).toHaveAttribute('data-passenger','true',{timeout:10_000});
  await expect(page.getByRole('button',{name:'Yolcu almayı kapat (1/3)'})).toBeVisible();

  const x=async(of:typeof main)=>Number(await of.getAttribute('data-x'));
  const start=await x(riding);
  await page.keyboard.down('KeyW');await page.waitForTimeout(900);await page.keyboard.up('KeyW');
  await page.keyboard.down('Space');await page.waitForTimeout(900);await page.keyboard.up('Space');
  await expect.poll(()=>x(riding),{timeout:10_000}).toBeGreaterThan(start+.8);
  await expect.poll(async()=>Math.abs(await x(riding)-await x(main))).toBeLessThan(.3);
  await rider.screenshot({path:info.outputPath('passenger.png')});

  await rider.getByRole('button',{name:'Araçtan in'}).click();
  await expect(riding).toHaveAttribute('data-passenger','false',{timeout:10_000});
  // Back in; when the driver gets out, the passenger is set down too.
  await rider.getByRole('button',{name:/yolcu olarak bin/}).click({timeout:15_000});
  await expect(riding).toHaveAttribute('data-passenger','true',{timeout:10_000});
  await page.getByRole('button',{name:'Araçtan in'}).click();
  await expect(main).toHaveAttribute('data-driving','false',{timeout:10_000});
  await expect(riding).toHaveAttribute('data-passenger','false',{timeout:10_000});
  await other.close();
});
