import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {companyForms} from '../packages/game-config/src/index';
import {portals,spotOf} from '../packages/world-system/src/index';
import {certify,credit,grow,place,spots,teach,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function person(page:Page,name:string,options:{years?:number;cash?:number;hall?:boolean}={}) {
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Company-browser-test-5'}});
  expect(registration.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
  await page.request.get('/api/life');
  const cookie=String(registration.headers()['set-cookie']).split(';')[0];
  if(options.years) await grow({cookie},options.years);
  if(options.cash) await credit({cookie},options.cash);
  if(options.hall) await place({cookie},spots.hall);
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
    await person(page,'Ada Yılmaz',{years:2,cash:companyForms.sole.capitalMinor,hall:true});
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
    await dialog.getByRole('radio',{name:'Yaprak'}).click();
    await page.screenshot({path:info.outputPath('company-found.png')});
    await dialog.getByLabel('Şirket adı').fill(market);
    await dialog.getByRole('button',{name:/Şirketi kur/}).click();
    await expect(page.locator('.spot-note')).toContainText('kuruldu',{timeout:15000});
    await openPanel(page);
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
    await expect(dialog.getByLabel('Şirket bakiyesi')).toHaveText('₺ 404,2'); // 18 TL sales minus 10% VAT
    await closePanel(page);
    await expect(page.getByLabel('150 oyun parası')).toBeVisible();

    // A listing is published and appears for job seekers.
    await openPanel(page);
    await dialog.getByRole('tab',{name:'Ekip'}).click();
    await dialog.getByLabel('Pozisyon',{exact:true}).fill('Kasiyer');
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
    await dialog.getByRole('tab',{name:'Ekip'}).click();
    const candidate=dialog.locator('.product-row',{hasText:'Efe Demir'});
    await expect(candidate).toContainText('16 yaş');
    await candidate.getByRole('button',{name:'Efe Demir adayını işe al'}).click();
    await expect(dialog.getByText('Bekleyen başvuru yok.')).toBeVisible();
    await expect(dialog.locator('.product-row',{hasText:'Efe Demir'})).toContainText('Kasiyer · ₺ 50 / vardiya');
    await dialog.getByRole('tab',{name:'Genel'}).click();
    await expect(dialog.getByRole('definition').filter({hasText:'₺ 50'}).first()).toBeVisible();
    await dialog.getByRole('tab',{name:'Ekip'}).click();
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
    await expect(applicant.getByLabel('297,5 oyun parası')).toBeVisible({timeout:15000}); // ₺50 wage minus 5% income tax
    await openPanel(applicant);
    const shift=applicant.getByRole('region',{name:'Şirket vardiyası'});
    await expect(shift.getByRole('status')).toContainText('₺ 50 · Ödendi');
    const career=employeePanel.getByRole('region',{name:'Şirket kariyeri'});
    await expect(career).toContainText('10 XP · 1 tamamlanan vardiya');
    await expect(career).toContainText('Junior Çalışan için 20 XP kaldı');
    await expect(employeePanel.getByRole('region',{name:'Şirket kariyer ağacı'}).getByRole('button',{name:/CEO/})).toBeVisible();
    await employeePanel.getByRole('region',{name:'Şirket kariyer ağacı'}).scrollIntoViewIfNeeded();
    await applicant.screenshot({path:info.outputPath('company-tree.png')});
    await expect(applicant.getByLabel('297,5 oyun parası')).toBeVisible();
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
    await dialog.getByRole('tab',{name:'Ekip'}).click();
    await expect(assignment).toContainText('Junior Çalışan');
    await expect(assignment).toContainText('₺ 54 / vardiya');
    await dialog.getByRole('button',{name:'Efe Demir çalışanını işten çıkar'}).click();
    await expect(dialog.getByText('Henüz çalışanın yok.')).toBeVisible();
    await openPanel(applicant).catch(()=>undefined);
  } finally {
    await second.close();
  }
});

test('the owner buys, advertises and bids where that is done in the city',async({page},info)=>{
  test.setTimeout(150000);
  await person(page,'Ada Yılmaz',{years:6,cash:3_000_000,hall:true});
  const dialog=page.getByRole('dialog'), name=`Kale Ticaret ${randomUUID().slice(0,6)}`;
  // Papers start at the counter of the town hall.
  await page.locator('[data-spot=registry]').getByRole('button',{name:'Şirket kuruluşu'}).click({timeout:20000});
  await dialog.getByLabel('Şirket adı').fill(name,{timeout:30000});
  await dialog.getByLabel('Başlangıç sermayesi (₺)').fill('20000');
  await dialog.getByRole('button',{name:/Şirketi kur/}).click();
  await expect(page.locator('.spot-note')).toContainText('kuruldu',{timeout:15000});
  await openPanel(page);
  await dialog.getByRole('tab',{name:'Büyüme'}).click();
  await page.screenshot({path:info.outputPath('growth.png')});
  await dialog.getByRole('button',{name:'Kargo ve depo şubesini aç'}).click();
  await expect(page.locator('.spot-note')).toContainText('şubesi açıldı',{timeout:15000});
  await openPanel(page);await dialog.getByRole('tab',{name:'Büyüme'}).click();
  await expect(dialog.getByRole('button',{name:'Kargo ve depo şubesini kapat'})).toBeVisible();
  await dialog.getByRole('button',{name:'El ilanı ver'}).click();
  await expect(page.locator('.spot-note')).toContainText('El ilanı başladı',{timeout:15000});
  await openPanel(page);
  await dialog.getByRole('tab',{name:'Anlaşma'}).click();
  const tender=dialog.getByRole('region').filter({hasText:'Teklife açık',has:page.getByLabel('Teklif (₺)')}).first();
  await tender.getByLabel('Teklif (₺)').fill('40');
  await page.screenshot({path:info.outputPath('trade.png')});
  await tender.getByRole('button',{name:'Teklif ver'}).click();
  await expect(page.locator('.spot-note')).toContainText('Teklif verildi',{timeout:15000});
  await openPanel(page);await dialog.getByRole('tab',{name:'Anlaşma'}).click();
  await expect(dialog.getByText(/kapalı zarfta · ₺ 40/)).toBeVisible();
  await dialog.getByRole('tab',{name:'Kayıtlar'}).click();
  await expect(dialog.getByRole('list',{name:'Resmî kayıt'})).toContainText('Vergi no');
  await expect(dialog.getByRole('list',{name:'Hesap hareketleri'})).toContainText('Reklam');
  await page.screenshot({path:info.outputPath('books.png')});
  await dialog.getByRole('tab',{name:'Ekip'}).click();
  await dialog.getByLabel('Departman adı').fill('Satış ekibi');
  await dialog.getByRole('button',{name:'Departman oluştur'}).click();
  await expect(dialog.getByRole('button',{name:'Satış ekibi departmanını sil'})).toBeVisible();
  await dialog.getByLabel('Pozisyon adı').fill('Kasiyer');await dialog.getByLabel('Pozisyon ücreti (₺)').fill('50');
  await dialog.getByRole('button',{name:'Pozisyon oluştur'}).click();
  await dialog.getByLabel('Hazır pozisyon').selectOption({label:'Kasiyer'});
  await expect(dialog.getByLabel('Vardiya ücreti (₺)',{exact:true})).toHaveValue('50');
  const cookie=(await page.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0];
  await certify({cookie},'driving_b');
  // Vehicles stand in the gallery and goods are made at the company's own place.
  const visit=async(zone:'w_gallery'|'w_plaza')=>{await page.goto('about:blank');await page.waitForTimeout(1500);await place({cookie},{zone,...portals[zone].spawn});await page.goto('/');await expect(page.locator('main')).toHaveAttribute('data-zone',zone,{timeout:20000});};
  await visit('w_gallery');
  const cars=page.locator('[data-spot=vehicles]');
  await cars.getByRole('button',{name:'Şirket aracı'}).click({timeout:20000});
  await cars.getByRole('button',{name:/Panelvan/}).click({timeout:20000});
  await expect(page.locator('.spot-note')).toContainText('Panelvan şirketin oldu',{timeout:15000});
  await page.screenshot({path:info.outputPath('gallery.png')});
  await visit('w_plaza');
  const firm=page.locator('[data-spot=firm]');
  await firm.getByRole('button',{name:new RegExp(name)}).click({timeout:20000});
  await firm.getByRole('button',{name:/Üret/}).click({timeout:20000});
  await expect(page.locator('.spot-note')).toContainText('3 paket üretildi',{timeout:15000});
  await page.screenshot({path:info.outputPath('firm.png')});
  await firm.getByRole('button',{name:/Sat · 3 paket/}).click({timeout:20000});
  await expect(page.locator('.spot-note')).toContainText('3 paket satıldı',{timeout:15000});
});

test('the job centre board shows adverts with their terms, and a lead sees only their department',async({page,browser},info)=>{
  test.setTimeout(150000);
  const mobile=info.project.name==='mobile', job=`Akşam kasiyeri ${randomUUID().slice(0,4)}`;
  const second=await browser.newContext({baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:960}});
  try {
    // The owner posts an advert with hours, a skill and benefits from the form.
    const owner=await second.newPage();
    await person(owner,'Ada Yılmaz',{years:2,cash:companyForms.sole.capitalMinor,hall:true});
    const ownerCookie={cookie:(await second.cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0]};
    const write={'X-Life-Request':'1',...ownerCookie};
    const found=await owner.request.post('/api/company/action',{headers:write,data:{requestId:randomUUID(),kind:'found',name:`Pano Büfe ${randomUUID().slice(0,6)}`,
      companyKind:'sole',sector:'retail',logo:'store',color:'green',site:'plaza',capitalMinor:companyForms.sole.capitalMinor}});
    expect(found.status()).toBe(200);
    await openPanel(owner);
    const panel=owner.getByRole('dialog');
    await panel.getByRole('tab',{name:'Ekip'}).click();
    await panel.getByLabel('Pozisyon',{exact:true}).fill(job);
    await panel.getByLabel('Vardiya ücreti (₺)').fill('55');
    await panel.getByLabel('Çalışma saatleri').selectOption('evening');
    await panel.getByLabel('Beceri şartı').selectOption('trade');
    await panel.getByLabel('En az seviye').selectOption('2');
    await panel.getByRole('checkbox',{name:'Yemek'}).check();
    await panel.getByRole('button',{name:'İlanı yayınla'}).click();
    await expect(panel.locator('.product-row',{hasText:job})).toContainText('16:00–24:00');

    // A job seeker walks to the board beside the station and reads it.
    await person(page,'Efe Demir',{years:2});
    const seeker={cookie:(await page.context().cookies()).filter(item=>item.name==='life_session').map(item=>`life_session=${item.value}`)[0]};
    const board=spotOf('street','jobs','district').spot;
    await page.goto('about:blank');
    await place(seeker,{zone:'district',...board.stand});
    await page.goto('/');
    const centre=page.locator('[data-spot=jobcenter]');
    await expect(centre.getByRole('button',{name:'İş bulma merkezi · ilanlar'})).toBeVisible({timeout:15000});
    await page.waitForTimeout(1200);
    await page.screenshot({path:info.outputPath('job-centre.png')});
    await centre.getByRole('button',{name:'İş bulma merkezi · ilanlar'}).click();
    const advert=page.getByRole('dialog').locator('.product-row',{hasText:job});
    await expect(advert).toContainText('16:00–24:00');
    await expect(advert).toContainText('Ticaret 2. seviye');
    await expect(advert).toContainText('Yan haklar: Yemek');
    // The board refuses applicants below the skill the advert asks for.
    await advert.getByRole('button',{name:/başvur/}).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('beceri seviyesine');
    await teach(seeker,{trade:12,creativity:12});
    await advert.getByRole('button',{name:/başvur/}).click();
    await expect(advert.getByRole('button',{name:/başvur/})).toHaveText('Başvuruldu');
    await page.screenshot({path:info.outputPath('job-board.png')});
    await closePanel(page);

    // Hired and made marketing lead, the new employee sees adverts but not hiring or money.
    await owner.reload();
    await openPanel(owner);
    await panel.getByRole('tab',{name:'Ekip'}).click();
    await panel.getByRole('button',{name:'Efe Demir adayını işe al'}).click();
    const assignment=panel.getByRole('region',{name:'Efe Demir departman ve rol'});
    await assignment.getByLabel('Departman').selectOption('marketing');
    await assignment.getByLabel('Rol').selectOption('lead');
    await assignment.getByRole('button',{name:'Görevi kaydet'}).click();
    await expect(assignment.getByRole('button',{name:'Görevi kaydet'})).toBeDisabled();

    await page.reload();
    await openPanel(page);
    const desk=page.getByRole('dialog');
    await desk.getByRole('tab',{name:'Departmanım'}).click();
    await expect(desk.getByRole('region',{name:'Şirket özeti'})).toContainText('Pazarlama · Sorumlu');
    await expect(desk.getByLabel('Şirket bakiyesi')).toHaveCount(0);
    await expect(desk.getByRole('button',{name:'Şirkete para yatır'})).toHaveCount(0);
    await desk.getByRole('tab',{name:'Ekip'}).click();
    await expect(desk.getByRole('button',{name:'İlanı yayınla'})).toHaveCount(0);
    await desk.getByRole('tab',{name:'Büyüme'}).click();
    await expect(desk.getByRole('button',{name:/şubesini aç/})).toHaveCount(0);
    const advertButton=desk.getByRole('button',{name:/ ver$/}).first();
    await expect(advertButton).toBeEnabled();
    await page.screenshot({path:info.outputPath(mobile?'lead-mobile.png':'lead-desk.png')});
    await advertButton.click();
    await expect(page.locator('.spot-note')).toContainText('başladı',{timeout:15000});
  } finally {await second.close();}
});
