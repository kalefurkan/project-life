import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {companyRules} from '../packages/game-config/src/index';
import {credit,grow,teach,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function person(page:Page,name:string,options:{years?:number;cash?:number}={}) {
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Company-browser-test-5'}});
  expect(registration.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
  await page.request.get('/api/life');
  const cookie=String(registration.headers()['set-cookie']).split(';')[0];
  if(options.years) await grow({cookie},options.years);
  if(options.cash) await credit({cookie},options.cash);
  await page.goto('/');
  await expect(page.getByLabel(/oyun parası/)).toBeVisible();
}
const openPanel=async(page:Page)=>{
  await page.getByRole('button',{name:'Şirket',exact:true}).click();
  await expect(page.getByRole('dialog').getByRole('heading',{name:'Şirket ve iş ilanları'})).toBeVisible();
};
const closePanel=async(page:Page)=>{
  await page.getByRole('dialog').getByRole('button',{name:'Kapat',exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};

test('an owner founds a company and hires an applicant through the panels',async({page,browser},info)=>{
  test.setTimeout(150000);
  const market=`Çınar Büfe ${randomUUID().slice(0,6)}`;
  const second=await browser.newContext({baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:960}});
  try {
    const applicant=await second.newPage();
    await person(page,'Ada Yılmaz',{years:2,cash:companyRules.kinds.sole.capitalMinor});
    await person(applicant,'Efe Demir');
    await expect(page.getByLabel('650 oyun parası')).toBeVisible();

    // The young applicant cannot found a company; the owner can, and the capital leaves the wallet.
    await openPanel(applicant);
    await applicant.getByRole('tab',{name:'Şirket kur'}).click();
    await applicant.getByLabel('Şirket adı').fill('Genç Girişim');
    await expect(applicant.getByRole('button',{name:/Şirketi kur/})).toBeDisabled();
    await expect(applicant.getByText('Yaşın yetmediği için şirket kurulamaz.')).toBeVisible();
    await closePanel(applicant);

    const dialog=page.getByRole('dialog');
    await openPanel(page);
    await page.getByRole('tab',{name:'Şirket kur'}).click();
    await dialog.getByLabel('Şirket adı').fill(market);
    await dialog.getByRole('button',{name:/Şirketi kur/}).click();
    await expect(dialog.getByRole('region',{name:'Şirket özeti'})).toContainText(market);
    await expect(dialog.getByLabel('Şirket bakiyesi')).toHaveText('₺ 400');
    const trade=dialog.getByRole('region',{name:'Üretim ve satış'});
    await trade.getByRole('button',{name:/Üret/}).click();
    await expect(page.getByRole('progressbar',{name:'Paketler hazırlanıyor'})).toBeVisible();
    await expect(page.locator('.spot-note')).toContainText('3 paket üretildi',{timeout:10000});
    await openPanel(page);
    await expect(trade).toContainText('Stok 3/30');
    await trade.getByRole('button',{name:/Sat · 3 paket/}).click();
    await expect(page.locator('.spot-note')).toContainText('3 paket satıldı',{timeout:10000});
    await openPanel(page);
    await expect(trade).toContainText('kalan talep 6');
    await expect(dialog.getByLabel('Şirket bakiyesi')).toHaveText('₺ 406');
    await closePanel(page);
    await expect(page.getByLabel('250 oyun parası')).toBeVisible();

    // A listing is published and appears for job seekers.
    await openPanel(page);
    await dialog.getByLabel('Pozisyon').fill('Kasiyer');
    await dialog.getByLabel('Vardiya ücreti (₺)').fill('50');
    await dialog.getByRole('button',{name:'İlanı yayınla'}).click();
    await expect(dialog.locator('.product-row',{hasText:'Kasiyer'}).first()).toContainText('0/1 dolu');
    await page.screenshot({path:info.outputPath('company-owner.png')});
    await closePanel(page);

    await openPanel(applicant);
    const row=applicant.getByRole('dialog').locator('.product-row',{hasText:market});
    await expect(row).toContainText('₺ 50 / vardiya');
    await row.getByRole('button',{name:'Kasiyer ilanına başvur'}).click();
    await expect(row.getByRole('button',{name:'Kasiyer ilanına başvur'})).toHaveText('Başvuruldu');
    await closePanel(applicant);

    // The owner sees the application, checks the wage reserve and hires.
    await openPanel(page);
    const candidate=dialog.locator('.product-row',{hasText:'Efe Demir'});
    await expect(candidate).toContainText('16 yaş');
    await candidate.getByRole('button',{name:'Efe Demir adayını işe al'}).click();
    await expect(dialog.getByText('Bekleyen başvuru yok.')).toBeVisible();
    await expect(dialog.locator('.product-row',{hasText:'Efe Demir'})).toContainText('Kasiyer · ₺ 50 / vardiya');
    await expect(dialog.getByRole('definition').filter({hasText:'₺ 50'}).first()).toBeVisible();
    await page.screenshot({path:info.outputPath('company-hired.png')});
    const assignment=dialog.getByRole('region',{name:'Efe Demir departman ve rol'});
    await assignment.getByLabel('Departman').selectOption('operations');
    await assignment.getByLabel('Rol').selectOption('lead');
    await assignment.getByRole('button',{name:'Görevi kaydet'}).click();
    await expect(dialog.getByRole('alert')).toContainText('en az 18');
    const worker={cookie:(await applicant.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0]};
    await grow(worker,2);
    await assignment.getByRole('button',{name:'Görevi kaydet'}).click();
    await expect(dialog.getByRole('alert')).toContainText('becerileri');
    await teach(worker,{management:12});
    await assignment.getByRole('button',{name:'Görevi kaydet'}).click();
    await expect(assignment.getByRole('button',{name:'Görevi kaydet'})).toBeDisabled();

    // The new employee sees the job, and the company stops paying when the owner lets them go.
    await openPanel(applicant);
    await expect(applicant.getByRole('region',{name:'Mevcut iş'})).toContainText('Kasiyer');
    const employeePanel=applicant.getByRole('dialog');
    await employeePanel.getByRole('tab',{name:'Departmanım'}).click();
    const operations=employeePanel.getByRole('region',{name:'Üretim ve satış'});
    await operations.getByRole('button',{name:/Üret/}).click();
    await expect(applicant.locator('.spot-note')).toContainText('3 paket üretildi',{timeout:10000});
    await openPanel(applicant);
    await employeePanel.getByRole('tab',{name:'Departmanım'}).click();
    await expect(operations).toContainText('Stok 3/30');
    await expect(employeePanel.getByLabel('Şirket bakiyesi')).toHaveCount(0);
    await employeePanel.getByRole('tab',{name:'İş ilanları'}).click();
    // The shift is worked at the company desk in the office.
    await employeePanel.getByRole('button',{name:'Ofisteki şirket masasına git'}).click();
    await applicant.getByRole('button',{name:'Ofise gir'}).click({timeout:25000});
    await expect(applicant.locator('main')).toHaveAttribute('data-zone','office',{timeout:15000});
    const desk=applicant.locator('[data-spot=company]');
    await desk.getByRole('button',{name:'Şirket vardiyasına başla'}).click({timeout:15000});
    for(const folder of ['Stok','Müşteri hizmetleri','Muhasebe']) await desk.getByRole('button',{name:folder,exact:true}).click({timeout:15000});
    await expect(applicant.getByLabel('300 oyun parası')).toBeVisible({timeout:15000});
    await openPanel(applicant);
    const shift=applicant.getByRole('region',{name:'Şirket vardiyası'});
    await expect(shift.getByRole('status')).toContainText('₺ 50 · Ödendi');
    const career=employeePanel.getByRole('region',{name:'Şirket kariyeri'});
    await expect(career).toContainText('10 XP · 1 tamamlanan vardiya');
    await expect(career).toContainText('Junior Çalışan için 20 XP kaldı');
    await expect(employeePanel.getByRole('region',{name:'Şirket kariyer ağacı'}).getByRole('button',{name:/CEO/})).toBeVisible();
    await employeePanel.getByRole('region',{name:'Şirket kariyer ağacı'}).scrollIntoViewIfNeeded();
    await applicant.screenshot({path:info.outputPath('company-tree.png')});
    await expect(applicant.getByLabel('300 oyun parası')).toBeVisible();
    await closePanel(applicant);
    // The owner marks the work, and a request that only the owner may grant waits at the employee.
    const {rows:[staff]}=await testDb().query('SELECT id FROM company_staff ORDER BY hired_at DESC LIMIT 1');
    await testDb().query(`WITH days AS (INSERT INTO payroll_records(staff_id,company_id,character_id,day,amount_minor,status) SELECT s.id,s.company_id,s.character_id,n,1,'unpaid' FROM company_staff s,generate_series(1,2) n WHERE s.id=$1 RETURNING id,day)
      INSERT INTO company_shifts(staff_id,day,completed_steps,ready_at,payroll_id) SELECT $1,day,3,now(),id FROM days`,[staff.id]);
    await dialog.getByRole('checkbox',{name:/terfiler otomatik/}).click();
    await expect(dialog.getByRole('checkbox',{name:/terfiler otomatik/})).not.toBeChecked();
    const desk2=applicant.locator('[data-spot=company]');
    await desk2.getByRole('button',{name:'Terfi iste · Junior Çalışan'}).click({timeout:20000});
    await expect(applicant.locator('.spot-note')).toContainText('İstek şirket sahibine iletildi',{timeout:15000});
    const request=dialog.getByRole('group',{name:'Efe Demir terfi isteği'});
    await expect(request).toBeVisible({timeout:15000});
    await dialog.getByRole('button',{name:'4 yıldız ver'}).click();
    await expect(dialog.getByRole('group',{name:'Efe Demir değerlendirmesi'})).toContainText('Bugünkü notu verdin.');
    await request.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('company-request.png')});
    await request.getByRole('button',{name:'Onayla'}).click();
    await expect(page.locator('.spot-note')).toContainText('Terfi onaylandı',{timeout:10000});
    await openPanel(page);
    await expect(assignment).toContainText('Junior Çalışan');
    await expect(assignment).toContainText('₺ 54 / vardiya');
    await dialog.getByRole('button',{name:'Efe Demir çalışanını işten çıkar'}).click();
    await expect(dialog.getByText('Henüz çalışanın yok.')).toBeVisible();
    await openPanel(applicant).catch(()=>undefined);
  } finally {
    await second.close();
  }
});
