import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {grow,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};
const letters=()=>[...randomUUID().replace(/-/g,'').slice(0,6)].map(ch=>'abcdefghjklmnoprstuvyz'[parseInt(ch,16)]).join('');

test('a manager appoints a headman from the account window, who then sees the office in the state panel',async({page},info)=>{
  test.setTimeout(90000);
  const name='Muhtar '+letters().replace(/^./,c=>c.toUpperCase());
  // Desktop and mobile run side by side: each takes its own neighbourhood.
  const office=info.project.name==='mobile'?'headman_n_marti':'headman_n_kumsal', place=info.project.name==='mobile'?'Martı':'Kumsal';
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'State-browser-test-5'}});
  expect(registered.status()).toBe(201);
  const created=await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}});
  expect(created.status()).toBe(201);
  const id=(await created.json()).character.id as string;
  await grow({cookie:String(registered.headers()['set-cookie']).split(';')[0]},20);
  await testDb().query('DELETE FROM government_offices WHERE office_id=$1',[office]);
  await testDb().query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[id]);
  try {
    await page.goto('/');
    await expect(page.getByLabel(/oyun parası/)).toBeVisible();
    await page.getByRole('button',{name:'Devlet'}).click();
    const dialog=page.getByRole('dialog');
    await dialog.getByRole('button',{name:'Seçimler',exact:true}).click();
    await expect(dialog.getByRole('region',{name:'Belediye başkanlığı seçim takvimi'})).toContainText('Her 30 gerçek günde bir');
    await expect(dialog.getByRole('region',{name:'Seçime katılacak belediyeler'}).locator('.election-contest')).toHaveCount(4);
    await page.screenshot({path:info.outputPath('secim-takvimi.png')});
    await dialog.getByRole('button',{name:'Belediye meclisi',exact:true}).click();
    await expect(dialog.getByRole('region',{name:'Belediye meclisi seçim takvimi'})).toContainText('Her 30 gerçek günde bir');
    await expect(dialog.getByRole('region',{name:'Seçime katılacak belediye meclisleri'}).getByRole('listitem')).toHaveCount(4);
    await page.screenshot({path:info.outputPath('meclis-secim-takvimi.png')});
    await dialog.getByRole('button',{name:'Milletvekilliği',exact:true}).click();
    await expect(dialog.getByRole('region',{name:'Milletvekilliği seçim takvimi'})).toContainText('Her 60 gerçek günde bir');
    const seats=dialog.getByRole('region',{name:'Milletvekilliği seçim çevresi'});
    await expect(seats).toContainText('Çınar İli · 7 sandalye');
    await expect(seats.getByRole('listitem')).toHaveCount(7);
    await page.screenshot({path:info.outputPath('milletvekilligi-secim-takvimi.png')});
    await dialog.getByRole('button',{name:'Kurumlar',exact:true}).click();
    await expect(dialog.getByRole('region',{name:'Ülke'})).toContainText('Ardıçova Cumhuriyeti');
    await expect(dialog.getByRole('region',{name:'Makamlarım'})).toContainText('Bir devlet makamın yok.');
    await dialog.getByText('Kıyı İlçesi').click();
    await expect(dialog.locator(`[data-office="${office}"]`)).toContainText('NPC vekil');
    await dialog.getByRole('button',{name:'Kapat',exact:true}).click();

    await page.getByRole('button',{name:'Hesabım',exact:true}).click();
    const admin=page.getByRole('region',{name:'Makam atama'});
    await admin.getByLabel('Makam').selectOption(office);
    await admin.getByLabel('Karakter adı').fill(name);
    await admin.getByRole('button',{name:'Ata'}).click();
    await expect(admin.getByRole('status')).toHaveText('Atandı.');
    await expect(admin).toContainText(`Şu an: ${name}`);
    await page.reload();

    await expect(page.getByLabel(/oyun parası/)).toBeVisible();
    await page.getByRole('button',{name:'Devlet'}).click();
    const mine=page.getByRole('dialog').getByRole('region',{name:'Makamlarım'});
    await expect(mine).toContainText(`${place} Muhtarı · Muhtarlıklar`);
    await page.screenshot({path:info.outputPath('state.png')});
    await mine.getByRole('button',{name:'Makamdan ayrıl'}).click();
    await expect(mine).toContainText('Bir devlet makamın yok.');
    await testDb().query("INSERT INTO government_offices(office_id,character_id) VALUES ('mayor_kiyi',$1)",[id]);
    await page.getByRole('dialog').getByRole('button',{name:'Kapat',exact:true}).click();
    await page.getByRole('button',{name:'Devlet'}).click();
    const projects=page.getByRole('region',{name:'Belediye proje önerileri'});
    await projects.getByRole('combobox',{name:'Proje mahallesi'}).selectOption('n_marti');
    await projects.getByRole('button',{name:'Proje öner'}).click();
    await expect(projects).toContainText('Ön inceleme bekliyor');
    await projects.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('belediye-proje-onerisi.png')});
    await testDb().query("UPDATE municipal_project_proposals SET status='reviewed',reviewed_by=$1,reviewed_at=clock_timestamp() WHERE proposer_id=$1",[id]);
    await page.getByRole('dialog').getByRole('button',{name:'Kapat',exact:true}).click();
    await page.getByRole('button',{name:'Devlet'}).click();
    const budget=page.getByRole('region',{name:'Belediye bütçeleri'});
    await budget.getByRole('spinbutton',{name:'Ödenek tutarı (₺)'}).fill('1500');
    await budget.getByRole('button',{name:'Ödenek iste'}).click();
    await expect(budget.getByRole('status')).toContainText('Ödenek teklifi onaya gönderildi.');
    await budget.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('belediye-odenegi.png')});
    await testDb().query("UPDATE municipal_allocations SET status='approved',decided_by=$1,decided_at=clock_timestamp() WHERE proposer_id=$1",[id]);
    await page.getByRole('dialog').getByRole('button',{name:'Kapat',exact:true}).click();
    await page.getByRole('button',{name:'Devlet'}).click();
    await budget.getByRole('button',{name:'İhaleyi yayımla'}).click();
    await expect(budget.getByText('İhale · Teklif alınıyor')).toBeVisible();
    await budget.getByText('İhale · Teklif alınıyor').scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('belediye-ihalesi.png')});
    const account='fixture-company:'+randomUUID();
    await testDb().query('INSERT INTO ledger_accounts(id) VALUES($1)',[account]);
    const {rows:[company]}=await testDb().query(
      "INSERT INTO companies(owner_id,name,kind,sector,account_id) VALUES($1,$2,'sole','construction',$3) RETURNING id",
      [id,'Saha Ekibi '+name,account]);
    const {rows:[tender]}=await testDb().query(`
      UPDATE tenders SET status='awarded' WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1)
      RETURNING id`,[id]);
    await testDb().query("INSERT INTO tender_bids(tender_id,company_id,amount_minor,bond_minor,status) VALUES($1,$2,100000,15000,'won')",
      [tender.id,company.id]);
    await page.getByRole('dialog').getByRole('button',{name:'Kapat',exact:true}).click();
    await page.getByRole('button',{name:'Devlet'}).click();
    const work=budget.locator('.election-contest').filter({hasText:'Saha işi 0/3'});
    await expect(work.getByRole('button',{name:'Adımı başlat'})).toBeVisible();
    await expect(work).toContainText('Alanı hazırla');
    await work.screenshot({path:info.outputPath('belediye-saha-isi.png')});
    const publicAdmin=page.getByRole('region',{name:'Kamu yönetimi',exact:true});
    await expect(publicAdmin.getByLabel('Yetki')).toContainText('Yerel vergi önerisi');
    await publicAdmin.getByLabel('Vardiya sayısı').fill('3');
    await publicAdmin.getByRole('button',{name:'Kadro ilanı aç'}).click();
    await expect(publicAdmin.getByRole('status')).toHaveText('Kadro ilanı yayımlandı.');
    const vacancy=publicAdmin.locator('.election-contest').filter({hasText:'Park ve bahçe görevlisi'});
    await expect(vacancy).toContainText('Başvuruya açık');
    await vacancy.screenshot({path:info.outputPath('belediye-personel-ilani.png')});
    await page.getByRole('dialog').getByRole('button',{name:'Hazine',exact:true}).click();
    const treasury=page.getByRole('region',{name:'Kamu hazinesi',exact:true});
    for(const label of ['Gelir vergisi','Kurumlar vergisi','Mülk vergisi','Satış vergisi','Araç vergisi','İşletme ruhsat bedeli']) {
      await expect(treasury.getByText(label,{exact:false}).first()).toBeVisible();
    }
    await treasury.getByText('Yürürlükteki vergi ve ruhsat oranları').scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('kamu-hazinesi.png')});


  } finally {
    await testDb().query('DELETE FROM municipal_vacancies WHERE created_by=$1',[id]);
    await testDb().query('DELETE FROM tender_bids WHERE tender_id IN (SELECT id FROM tenders WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1))',[id]);
    await testDb().query('DELETE FROM tenders WHERE municipal_allocation_id IN (SELECT id FROM municipal_allocations WHERE proposer_id=$1)',[id]);
    await testDb().query('DELETE FROM municipal_allocations WHERE proposer_id=$1',[id]);
    await testDb().query('DELETE FROM municipal_project_proposals WHERE proposer_id=$1',[id]);
    await testDb().query('DELETE FROM government_offices WHERE character_id=$1',[id]);
    await testDb().query('DELETE FROM government_offices WHERE office_id=$1',[office]);
  }
});
