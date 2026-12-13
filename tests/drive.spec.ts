import {expect,test} from '@playwright/test';
import {garages} from '../packages/world-system/src/index';
import {certify,place,choices} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'needs the test database');
test('a licensed player rents a car, drives it along the street and gets out',async({page},info)=>{
  test.setTimeout(120_000);
  const touch=info.project.name.includes('mobile');
  await page.goto('/');
  const created=await page.evaluate(async()=>{
    const write={'content-type':'application/json','x-life-request':'1'};
    const id=crypto.randomUUID();
    await fetch('/api/register',{method:'POST',headers:write,body:JSON.stringify({email:`${id}@example.test`,password:'Drive-test-passphrase-7'})});
    return (await fetch('/api/character',{method:'POST',headers:write,body:JSON.stringify({name:'Ada Sürücü',outfit:'sage'})})).status;
  });
  expect(created).toBe(201);
  const cookie=(await page.context().cookies()).find(item=>item.name.includes('life')||item.value.length>20)!;
  const headers={cookie:`${cookie.name}=${cookie.value}`};
  await place(headers,{zone:'district',...garages[0].stand});
  await certify(headers,'driving_b');
  await page.reload();
  const main=page.locator('main');
  await expect(main).toHaveAttribute('data-registered','true',{timeout:30_000});
  
  await choices(page,/Otopark.* · \d/);
  await page.getByRole('button',{name:/^Otomobil · ₺/}).click();
  await expect(main).toHaveAttribute('data-driving','true',{timeout:10_000});
  await page.screenshot({path:info.outputPath('in-car.png')});
  const x=async()=>Number(await main.getAttribute('data-x'));
  const start=await x();
  const hold=async(name:string,key:string,ms:number)=>{
    if(!touch) {await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);return;}
    const button=page.getByRole('button',{name,exact:true});
    await button.dispatchEvent('pointerdown',{pointerId:1,button:0,bubbles:true});
    await page.waitForTimeout(ms);
    await button.dispatchEvent('lostpointercapture',{pointerId:1,bubbles:true});
  };
  if(touch) await page.evaluate(()=>{Element.prototype.setPointerCapture=()=>undefined;});
  await hold('Gaz','KeyW',900);
  await expect.poll(x).toBeGreaterThan(start+.8);
  await page.screenshot({path:info.outputPath('driving.png')});
  await hold('Fren','KeyS',500);
  await expect(page.getByLabel('Hız')).toHaveText('0 km/sa',{timeout:8000});
  await page.getByRole('button',{name:'Araçtan in'}).click();
  await expect(main).toHaveAttribute('data-driving','false',{timeout:10_000});
  await expect(page.getByRole('button',{name:'Otomobil: bin'})).toBeVisible();
  await page.screenshot({path:info.outputPath('out.png')});
  const net=await page.evaluate(()=>(window as unknown as {__moveNet:{corrections:number}}).__moveNet);
  expect(net.corrections).toBeLessThanOrEqual(4);       // getting in and out are answered by the server
});
