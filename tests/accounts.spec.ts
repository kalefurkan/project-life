import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('register, choose a character, and return after logout',async({page},info)=>{
  test.setTimeout(90000);
  const email=`${randomUUID()}@example.test`;
  const password='Local-browser-passphrase-5';
  const accountButton=page.getByRole('button',{name:'Hesap',exact:true});
  const profile=page.getByRole('region',{name:'Karakter profili'});
  const dialog=page.getByRole('dialog');

  await page.goto('/');
  await accountButton.click();
  await expect(dialog.getByRole('heading',{name:'Mahalleye giriş'})).toBeVisible();
  await page.screenshot({path:test.info().outputPath('login.png')});
  await dialog.getByRole('button',{name:'Yeni hesap oluştur'}).click();
  await dialog.getByLabel('E-posta').fill(email);
  await dialog.getByLabel('Parola').fill(password);
  await dialog.getByRole('button',{name:'Kayıt ol'}).click();
  await expect(dialog.getByRole('heading',{name:'Karakterini oluştur'})).toBeVisible();
  await dialog.getByLabel('Ad ve soyad').fill('Çağla Işık');
  await dialog.getByRole('tab',{name:'Kıyafet'}).click();
  await dialog.getByRole('radio',{name:'Adaçayı'}).check();
  await page.screenshot({path:test.info().outputPath('character.png')});
  await dialog.getByRole('button',{name:'Mahalleye katıl'}).click();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await expect(dialog).toHaveCount(0);

  await page.reload();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await page.getByRole('button',{name:'Hesabım'}).click();
  await dialog.getByRole('button',{name:'Çıkış yap'}).click();
  await expect(profile.getByText('Deniz Kaya')).toBeVisible();
  await accountButton.click();
  await dialog.getByLabel('E-posta').fill(email);
  await dialog.getByLabel('Parola').fill(password);
  await dialog.getByRole('button',{name:'Giriş yap'}).click();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await expect(profile.getByText('16 yaş', {exact:false})).toBeVisible();

  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  await expect(page.locator('canvas')).toHaveAttribute('data-market-door', /,/);
  const coordinates=(await page.locator('canvas').getAttribute('data-market-door'))!;
  const [x,y]=coordinates.split(',').map(Number);
  if(info.project.name==='mobile') await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.getByRole('button',{name:/Markete gir/}).click({timeout:20000});
  await page.getByRole('button',{name:'Alışveriş'}).click();
  await expect(dialog.getByRole('heading',{name:'Çınar Market'})).toBeVisible();
  await dialog.getByRole('button',{name:'Su satın al'}).click();
  await expect(dialog.getByText('Cüzdan · ₺ 242')).toBeVisible();
  await page.screenshot({path:info.outputPath('market-purchase.png')});
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:'Çanta'}).click();
  await expect(dialog.getByText('Su +24 · Çantada 1')).toBeVisible();
  await dialog.getByRole('button',{name:'Su tüket'}).click();
  await expect(dialog.getByText('Çantanda tüketilebilir ürün yok.')).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await expect(page.getByRole('meter',{name:'Su',exact:true})).toHaveAttribute('value',/^(92|91)$/);
  await page.getByRole('button',{name:'Bankayı aç'}).click();
  await dialog.getByLabel('Tutar (₺)').fill('50,50');
  await dialog.getByRole('button',{name:'Para yatır'}).click();
  await expect(dialog.getByText('₺ 50,5',{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('bank.png')});
  await dialog.getByLabel('Tutar (₺)').fill('10,50');
  await dialog.getByRole('button',{name:'Para çek'}).click();
  await expect(dialog.getByText('₺ 40',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();

  await page.getByRole('button',{name:'Alışveriş'}).click();
  await dialog.getByRole('button',{name:'Market görevleri'}).click();
  await expect(dialog.getByRole('heading',{name:'Market kariyeri'})).toBeVisible();
  const priceTask=dialog.getByRole('button',{name:'Fiyat kontrolüne başla'});
  await expect(priceTask).toBeDisabled();
  await expect(dialog.getByText('Market çırağı',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'İşe başla'}).click();
  const finish=dialog.getByRole('button',{name:'İşi tamamla'});
  await expect(finish).toBeDisabled();
  const shelves:Record<string,string>={Su:'İçecek rafı',Elma:'Meyve rafı',Sandviç:'Hazır gıda rafı'};
  for(let placed=0;placed<3;placed++) {
    const stock=dialog.locator('.stock-current strong');
    const product=await stock.textContent();
    if(placed===0) {
      await page.screenshot({path:info.outputPath('shelf-shift.png')});
      const wrong=Object.values(shelves).find(shelf=>shelf!==shelves[product!])!;
      await dialog.getByRole('button',{name:wrong,exact:true}).click();
      await expect(dialog.getByRole('alert')).toContainText('başka bir rafa ait');
    }
    await dialog.getByRole('button',{name:shelves[product!],exact:true}).click();
    await expect(dialog.locator('progress')).toHaveAttribute('value',String(placed+1));
  }
  await expect(finish).toBeEnabled({timeout:12000});
  await finish.click();
  await expect(page.getByLabel('217 oyun parası')).toBeVisible();
  await expect(dialog.getByRole('status')).toContainText('Cüzdanına ₺ 15 eklendi');
  await expect(dialog.getByLabel('Market deneyimi')).toHaveText('10 XP');
  await dialog.getByText('Son vardiyalar',{exact:true}).click();
  await expect(dialog.getByText('₺ 15 · +10 XP',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'İşe başla'}).click();
  for(let placed=0;placed<3;placed++) {
    const product=await dialog.locator('.stock-current strong').textContent();
    await dialog.getByRole('button',{name:shelves[product!],exact:true}).click();
    await expect(dialog.locator('progress')).toHaveAttribute('value',String(placed+1));
  }
  await expect(finish).toBeEnabled({timeout:12000});
  await finish.click();
  // A new title is asked for: the first one is certain once experience and competence are there.
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:'Beceriler',exact:true}).click();
  await dialog.getByRole('button',{name:'Market terfisine başvur'}).click();
  await expect(dialog.getByText('Market · Market görevlisi',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:'Alışveriş'}).click();
  await dialog.getByRole('button',{name:'Market görevleri'}).click();
  await expect(dialog.getByText('Market görevlisi',{exact:true})).toBeVisible();
  await expect(priceTask).toBeEnabled();
  await page.screenshot({path:info.outputPath('market-career.png')});
  await priceTask.click();
  await expect(dialog.getByRole('heading',{name:'Fiyat etiketi kontrolü'})).toBeVisible();
  await dialog.getByText('Market kataloğu',{exact:true}).click();
  const prices:Record<string,string>={Su:'₺ 8',Elma:'₺ 12',Sandviç:'₺ 22'};
  for(let checked=0;checked<3;checked++) {
    const product=await dialog.locator('.stock-current strong').textContent();
    const labels=dialog.locator('.price-check .shelf-buttons button');
    if(checked===0) {
      await page.screenshot({path:info.outputPath('price-check.png')});
      const wrong=(await labels.allTextContents()).find(label=>label!==prices[product!])!;
      await dialog.getByRole('button',{name:wrong,exact:true}).click();
      await expect(dialog.getByRole('alert')).toContainText('katalog fiyatıyla eşleşmiyor');
    }
    await dialog.getByRole('button',{name:prices[product!],exact:true}).click();
    await expect(dialog.locator('progress')).toHaveAttribute('value',String(checked+1));
  }
  await expect(finish).toBeEnabled({timeout:12000});
  await finish.click();
  await expect(dialog.getByLabel('Market deneyimi')).toHaveText('35 XP');
  await dialog.getByText('Son vardiyalar',{exact:true}).click();
  await expect(dialog.getByText('₺ 21,6 · +15 XP',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();

  await page.reload();
  await expect(page.getByLabel('253,6 oyun parası')).toBeVisible();
  await expect(page.getByRole('meter',{name:'Su',exact:true})).toHaveAttribute('value',/^(70|69)$/);
  await expect(page.getByRole('meter',{name:'Enerji',exact:true})).toHaveAttribute('value',/^(74|73)$/);
  await page.getByRole('button',{name:'Bankayı aç'}).click();
  await expect(dialog.getByText('₺ 40',{exact:true})).toBeVisible();
});
