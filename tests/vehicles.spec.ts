import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {garages} from '../packages/world-system/src/index';
import {certify,credit,place,testDb,choices} from './support';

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
  await place(headers,{zone:'district',...garages[2].stand});
  expect((await trade({kind:'buy',model:'car'})).status()).toBe(200);
  const [car]=(await garage()).owned;
  expect(car.plate).toMatch(/^PL \d{4,}$/);

  // §32: a car has a tank. A full one needs nothing; this one is nearly empty.
  expect(await code({kind:'refuel',id:car.id})).toBe('TANK_FULL');
  expect(await code({kind:'service',id:car.id})).toBe('SERVICE_EARLY');
  await testDb().query('UPDATE owned_vehicles SET fuel_m=31,service_m=0 WHERE id=$1',[car.id]);
  const fuel=async()=>(await testDb().query('SELECT fuel_m FROM owned_vehicles WHERE id=$1',[car.id])).rows[0].fuel_m as number|null;

  await page.goto('/');
  const main=page.locator('main');
  await expect(main).toHaveAttribute('data-registered','true',{timeout:30_000});
  await choices(page,/Otoparkı · \d/);
  await page.getByRole('button',{name:`Otomobil · ${car.plate}`}).click();
  await expect(main).toHaveAttribute('data-driving','true',{timeout:10_000});
  const tank=page.getByLabel('Depo',{exact:true});
  await expect(tank).toHaveText('Depo %1');
  await page.screenshot({path:info.outputPath('own-car.png')});
  await expect(page.getByLabel('Bakım',{exact:true})).toHaveText('Bakım gecikti');
  // Driving uses it up.
  // The pedal stays down until the gauge moves: how far a fixed time carries the car depends on the machine's load.
  await page.keyboard.down('KeyW');
  await expect(tank).not.toHaveText('Depo %1',{timeout:15_000});
  await page.keyboard.up('KeyW');
  await page.keyboard.down('Space');await page.waitForTimeout(900);await page.keyboard.up('Space');
  // The pump of the car park fills it from the driver's seat.
  await page.getByRole('button',{name:/Depoyu doldur/}).click();
  await expect(tank).toHaveText('Depo %100',{timeout:10_000});
  await expect.poll(fuel).toBeNull();
  // So does the service, which gives the car its speed back.
  await page.getByRole('button',{name:/Bakım yaptır/}).click();
  await expect(page.getByLabel('Bakım',{exact:true})).toHaveCount(0,{timeout:10_000});
  await page.getByRole('button',{name:'Araçtan in'}).click();
  await expect(main).toHaveAttribute('data-driving','false',{timeout:10_000});
  // §32: the car stays where it was left; the server keeps its place, so a restart brings it back there.
  await expect.poll(async()=>(await testDb().query('SELECT park_zone,park_x FROM owned_vehicles WHERE id=$1',[car.id])).rows[0].park_zone,{timeout:30_000}).toBe('district');

  // Sold from the panel: it leaves the street and the money comes back.
  // The drive ends wherever the fuel let it: back to the car park first. The page leaves before the position is set,
  // or the room would save where the character stood over it.
  await page.goto('about:blank');await page.waitForTimeout(1000);
  await place(headers,{zone:'district',...garages[2].stand});
  await page.goto('/');
  await expect(main).toHaveAttribute('data-registered','true',{timeout:30_000});
  await choices(page,/Otoparkı · \d/);
  await page.getByRole('button',{name:'Galeri ve garajım'}).click();
  await page.screenshot({path:info.outputPath('gallery.png')});
  await page.getByRole('button',{name:`${car.plate} sat`}).click();
  await expect(page.getByRole('status').filter({hasText:'satıldı'})).toBeVisible({timeout:15_000});
  expect((await garage()).owned).toEqual([]);

  // A vehicle loan needs income; with it, the car is financed and cannot be sold yet.
  await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) SELECT 'wallet:'||id,'treasury',60000,'payroll' FROM characters WHERE name=$1",[name]);
  await testDb().query('UPDATE life_state SET balance_minor=balance_minor+60000 WHERE character_id=(SELECT id FROM characters WHERE name=$1)',[name]);
  expect((await garage()).loanLimitMinor).toBeGreaterThanOrEqual(100_000);
  await place(headers,{zone:'district',...garages[2].stand});
  expect((await trade({kind:'buy',model:'car',loanDays:10})).status()).toBe(200);
  const [financed]=(await garage()).owned;
  expect(financed.financed).toBe(true);
  expect(await code({kind:'sell',id:financed.id})).toBe('VEHICLE_FINANCED');
});
