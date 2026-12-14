import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {testDb,menu} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};

test('a farm owner grows wheat, sees it in store and puts it up for sale from the supply tab',async({page},info)=>{
  test.setTimeout(90000);
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Supply-browser-test-5'}})).status()).toBe(201);
  const created=await page.request.post('/api/character',{headers:write,data:{name:'Fatma Tarla',outfit:'sage'}});
  const owner=(await created.json()).character.id as string, account='fixture-company:'+randomUUID(), db=testDb();
  await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
  const {rows:[farm]}=await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole','agriculture',$3,300000) RETURNING id",
    [owner,'Tarla '+randomUUID().slice(0,6),account]);
  await db.query("INSERT INTO company_sites(company_id,site,main) VALUES ($1,'farm',true)",[farm.id]);
  await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',300000,'company_funding')",[account]);

  await page.goto('/');
  await expect(page.getByLabel(/oyun parası/)).toBeVisible();
  await menu(page,'Şirket');
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('tab',{name:'Tedarik'}).click();
  const supply=dialog.getByRole('region',{name:'Tedarik zinciri'});
  await expect(supply.getByText('Depo · 0/160 birim yer · 1 kişi')).toBeVisible();
  await expect(supply.getByText('Depo boş.')).toBeVisible();

  const wheat=supply.getByRole('list',{name:'Üretilebilen mallar'}).locator('[data-good="wheat"]');
  await expect(wheat).toContainText('Buğday · ham madde → 6 birim');
  await wheat.getByRole('button',{name:'Üret'}).click();
  await expect(supply.getByText('Buğday üretimi başladı.')).toBeVisible();
  await expect(wheat).toContainText('Üretiliyor: 6 birim ★☆☆');

  // The batch ends; the tab refreshes on its own.
  await db.query("UPDATE production_runs SET ready_at=clock_timestamp()-interval '1 second' WHERE company_id=$1",[farm.id]);
  await expect(supply.getByRole('list',{name:'Şirket stoğu'})).toContainText('Buğday ★☆☆ · 6 birim',{timeout:10000});

  const price=supply.getByRole('list',{name:'Satış fiyatları'}).locator('[data-good="wheat"]');
  await price.getByLabel('₺').fill('0,10');
  await price.getByRole('button',{name:'Fiyat koy'}).click();
  await expect(supply.getByRole('status')).toHaveText('Fiyat izin verilen sınırların dışında.');
  await price.getByLabel('₺').fill('0,50');
  await price.getByRole('button',{name:'Fiyat koy'}).click();
  await expect(price).toContainText('senin fiyatın ₺ 0,5 ');
  await price.getByRole('button',{name:'Satıştan çek'}).click();
  await expect(price).toContainText('satışta değil');

  // §37: an NPC hand is taken on and let go; it is always shown as an NPC.
  await supply.getByRole('button',{name:'NPC çalışan al'}).click();
  const workers=supply.getByRole('list',{name:'NPC çalışanlar'});
  await expect(workers).toContainText('NPC · ');
  await expect(supply).toContainText('NPC müşteriler bugün 0 birim aldı');
  await page.screenshot({path:info.outputPath('npc.png')});
  await workers.getByRole('button',{name:/işten çıkar/}).click();
  await expect(workers.getByRole('listitem')).toHaveCount(0);
});
