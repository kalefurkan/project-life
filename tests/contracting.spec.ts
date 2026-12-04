import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {buildStages} from '../packages/game-config/src/index';
import {growthIds,lotsOf} from '../packages/world-system/src/index';
import {credit,place,recyclePlots,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};

async function join(page:Page,name:string,bankMinor=0) {
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Contract-browser-test-5'}})).status()).toBe(201);
  const created=await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}});
  expect(created.status()).toBe(201);
  await page.request.get('/api/life');
  if(bankMinor) {
    const cookie=(await page.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0];
    await credit({cookie},bankMinor);
    expect((await page.request.post('/api/life/action',{headers:write,data:{requestId:randomUUID(),kind:'deposit',amountMinor:bankMinor}})).status()).toBe(200);
  }
  return (await created.json()).character.id as string;
}
/** Test fixture: a plot in the first growth area the city still owns. Earlier runs may have built on all; then the first is cleared. */
async function growthPlot() {
  await recyclePlots();
  const db=testDb();
  for(const lot of lotsOf(growthIds[0])) {
    const {rows}=await db.query("SELECT 1 FROM properties WHERE id=$1 AND (owner_id IS NOT NULL OR reserved OR type<>'land' OR build_type IS NOT NULL)",[lot.id]);
    if(!rows.length) return lot;
  }
  const lot=lotsOf(growthIds[0])[0];
  await db.query("UPDATE construction_projects SET status='cancelled' WHERE property_id=$1 AND status IN ('offered','active')",[lot.id]);
  await db.query("UPDATE properties SET owner_id=NULL,type='land',use='empty',build_type=NULL,reserved=false,sale_minor=NULL,rent_minor=NULL,tenant_id=NULL WHERE id=$1",[lot.id]);
  await db.query('UPDATE properties SET owner_id=NULL WHERE parent_id=$1',[lot.id]);
  return lot;
}

test('a plot owner and a contractor build on a plot in a growth area, stage by stage',async({browser},info)=>{
  test.setTimeout(240000);
  const owner=await (await browser.newContext()).newPage(), builder=await (await browser.newContext()).newPage();
  const lot=await growthPlot();
  await join(owner,'Ada Arsa',500_000);
  const canId=await join(builder,'Can Yapı');
  const account='fixture-company:'+randomUUID(), company='Çınar Yapı '+randomUUID().slice(0,4);
  // Contractors from earlier test runs are closed, so the list shows this one.
  await testDb().query("UPDATE companies SET closed_at=now() WHERE sector='construction' AND closed_at IS NULL");
  await testDb().query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
  await testDb().query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole','construction',$3,2000000)",[canId,company,account]);
  await testDb().query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',2000000,'company_funding')",[account]);
  expect((await owner.request.post('/api/property/action',{headers:write,data:{kind:'buy',id:lot.id}})).status()).toBe(200);

  // The owner offers a contract from the construction panel.
  await owner.goto('/');
  await expect(owner.getByLabel(/oyun parası/)).toBeVisible();
  await owner.getByRole('button',{name:'İnşaat'}).click();
  const offer=owner.getByRole('dialog').getByRole('region',{name:'Sözleşme öner'});
  await offer.getByLabel('Müteahhit').selectOption({label:company});
  await offer.getByLabel('Yapı türü').selectOption('office');
  await offer.getByLabel('Sözleşme bedeli (₺)').fill('1500');
  await offer.getByRole('button',{name:'Sözleşme öner'}).click();
  await expect(owner.getByText('Sözleşme önerisi şirkete gitti.')).toBeVisible({timeout:10000});

  // The contractor stands at the plot's gate in the growth area.
  const cookie=(await builder.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0];
  await place({cookie},{zone:growthIds[0],x:lot.x,z:lot.z+lot.d/2+2} as never);
  // The contractor signs, plans, pays the paperwork, buys a forklift and orders the materials.
  await builder.goto('/');
  await expect(builder.getByLabel(/oyun parası/)).toBeVisible();
  await builder.getByRole('button',{name:'İnşaat'}).click();
  const dialog=builder.getByRole('dialog'), site=dialog.getByRole('region',{name:/^İnşaat: Arsa/});
  const done=async(text:string)=>{await expect(dialog.getByRole('status').filter({hasText:text})).toBeVisible({timeout:10000});};
  await site.getByRole('button',{name:'Sözleşmeyi kabul et'}).click();await done('Sözleşme imzalandı');
  await site.getByRole('button',{name:'İnşaat takvimini hazırla'}).click();await done('takvimi hazırlandı');
  await expect(site).toContainText('Takvime uygun ilerliyor.');
  for(let i=0;i<2;i++) {await site.getByRole('button',{name:/ücretini öde/}).click();await done('Sonraki aşamaya geçildi');}
  await dialog.getByLabel('Makine satın al').selectOption('forklift');
  await dialog.getByRole('button',{name:'Satın al',exact:true}).click();await done('Makine şirkete katıldı');
  await site.getByRole('button',{name:/Eksikleri sipariş et/}).click();await done('Malzeme sipariş edildi');
  await site.getByRole('button',{name:/hafriyata geç/}).click();await done('Sonraki aşamaya geçildi');
  await expect(site).toContainText('Aşama 5/15: Hafriyat');

  // Excavation needs a machine and a worker on the plot.
  await site.getByLabel('Operatörlü makine kirala').selectOption('backhoe');
  await site.getByRole('button',{name:'Kirala'}).click();await done('Makine operatörüyle');
  await site.getByRole('button',{name:'Arsaya yürü'}).click();
  await expect(builder.getByRole('dialog')).toHaveCount(0);
  // The server knows where the character stands; it starts the unit only on the plot.
  await expect.poll(async()=>{
    const r=await builder.request.post('/api/construction/action',{headers:write,data:{kind:'work_start',projectId:(await testDb().query("SELECT id FROM construction_projects WHERE property_id=$1 AND status='active'",[lot.id])).rows[0].id}});
    return r.status()===200?'ok':(await r.json()).code;
  },{timeout:60000,intervals:[2000]}).toBe('ok');
  await builder.getByRole('button',{name:'İnşaat'}).click();
  await expect(site.getByRole('button',{name:/Çalışıyorsun|İş birimini bitir/})).toBeVisible({timeout:10000});
  await expect(site.getByRole('button',{name:'İş birimini bitir'})).toBeEnabled({timeout:15000});
  await site.getByRole('button',{name:'İş birimini bitir'}).click();await done('ücret cüzdanına geçti');
  await expect(site).toContainText('iş 1/');
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await builder.waitForTimeout(16000);
  await builder.screenshot({path:info.outputPath('stage-5-excavation.png')});
  // The map shows the plot as a site, and two NPC workers stand at it.
  await builder.getByRole('button',{name:'Haritayı aç'}).click();
  await expect(builder.locator(`.large-map [data-plot="${lot.id}"]`)).toHaveAttribute('data-status','active');
  await expect(builder.locator('.large-map')).toContainText('Şantiye '+lot.n);
  await builder.waitForTimeout(600);await builder.screenshot({path:info.outputPath('map.png')});
  await builder.getByRole('dialog').getByRole('button',{name:'Kapat'}).click();

  // Later stages are shown by the plot model as well; the test moves the project on to check how they look.
  for(const name of ['Taşıyıcı sistem','Duvarlar','Dış cephe']) {
    await testDb().query('UPDATE construction_projects SET stage=$2 WHERE property_id=$1 AND status=$3',[lot.id,buildStages.findIndex(stage=>stage.name===name)+1,'active']);
    await builder.waitForTimeout(16000);
    await builder.screenshot({path:info.outputPath(`stage-${name}.png`)});
  }
  await testDb().query('UPDATE construction_projects SET stage=$2 WHERE property_id=$1 AND status=$3',[lot.id,buildStages.length,'active']);
  await builder.getByRole('button',{name:'İnşaat'}).click();
  await site.getByRole('button',{name:'Binayı teslim et'}).click();await done('Bina teslim edildi');
  const {rows:[built]}=await testDb().query('SELECT type FROM properties WHERE id=$1',[lot.id]);
  expect(built.type).toBe('office');
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await builder.waitForTimeout(16000);
  await builder.screenshot({path:info.outputPath('built.png')});
});
