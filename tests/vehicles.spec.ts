import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {garages} from '../packages/world-system/src/index';
import {certify,credit,place,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'needs the test database');
// §32: the gallery. Buying needs a licence and a car park; the car leaves the garage and can be sold back.
test('a player buys a vehicle at the gallery, takes it out, and sells it; a loan keeps it from being sold',async({page},info)=>{
  test.setTimeout(150_000);
  const write={'x-life-request':'1'};
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Garage-browser-test-6'}})).status()).toBe(201);
  const name=`Galeri ${randomUUID().replace(/[^a-z]/g,'').slice(0,6)}`;
  expect((await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
  const cookie=(await page.context().cookies()).find(item=>item.value.length>20)!;
  const headers={cookie:`${cookie.name}=${cookie.value}`};
  const trade=(data:object)=>page.request.post('/api/garage/action',{headers:write,data});
  const code=async(data:object)=>((await (await trade(data)).json()) as {code?:string}).code;
  type Garage={owned:{id:string;plate:string;financed:boolean}[];loanLimitMinor:number};
  const garage=async()=>(await (await page.request.get('/api/garage')).json()) as Garage;

  await place(headers,{zone:'district',x:-4,z:1});
  await credit(headers,200_000);
  await certify(headers,'driving_b');
  expect(await code({kind:'buy',model:'car'})).toBe('WRONG_PLACE');
  await place(headers,{zone:'district',...garages[0].stand});
  expect((await trade({kind:'buy',model:'car'})).status()).toBe(200);
  const [car]=(await garage()).owned;
  expect(car.plate).toMatch(/^PL \d{4,}$/);

  await page.goto('/');
  const main=page.locator('main');
  await expect(main).toHaveAttribute('data-registered','true',{timeout:30_000});
  await page.getByRole('button',{name:`Otomobil · ${car.plate}`}).click({timeout:30_000});
  await expect(main).toHaveAttribute('data-driving','true',{timeout:10_000});
  await page.screenshot({path:info.outputPath('own-car.png')});
  await page.getByRole('button',{name:'Araçtan in'}).click();
  await expect(main).toHaveAttribute('data-driving','false',{timeout:10_000});

  // Sold from the panel: it leaves the street and the money comes back.
  await page.reload();
  await expect(main).toHaveAttribute('data-registered','true',{timeout:30_000});
  // Away from the car park its buttons are one: clicking it walks there first.
  const gallery=page.getByRole('button',{name:'Galeri ve garajım'}), park=page.getByRole('button',{name:'Çınar Otopark'});
  await expect(gallery.or(park)).toBeVisible({timeout:30_000});
  if(await park.isVisible()) await park.click();
  await gallery.click({timeout:30_000});
  await page.screenshot({path:info.outputPath('gallery.png')});
  await page.getByRole('button',{name:`${car.plate} sat`}).click();
  await expect(page.getByRole('status').filter({hasText:'satıldı'})).toBeVisible({timeout:15_000});
  expect((await garage()).owned).toEqual([]);

  // A vehicle loan needs income; with it, the car is financed and cannot be sold yet.
  await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) SELECT 'wallet:'||id,'treasury',60000,'payroll' FROM characters WHERE name=$1",[name]);
  await testDb().query('UPDATE life_state SET balance_minor=balance_minor+60000 WHERE character_id=(SELECT id FROM characters WHERE name=$1)',[name]);
  expect((await garage()).loanLimitMinor).toBeGreaterThanOrEqual(100_000);
  await place(headers,{zone:'district',...garages[0].stand});
  expect((await trade({kind:'buy',model:'car',loanDays:10})).status()).toBe(200);
  const [financed]=(await garage()).owned;
  expect(financed.financed).toBe(true);
  expect(await code({kind:'sell',id:financed.id})).toBe('VEHICLE_FINANCED');
});
