import {menu,hud} from './support';
import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('register, choose a character, and return after logout',async({page},info)=>{
  test.setTimeout(240000);
  const email=`${randomUUID()}@example.test`;
  const password='Local-browser-passphrase-5';
  const accountButton=page.getByRole('button',{name:'Hesap',exact:true});
  const profile=page.getByRole('region',{name:'Karakter profili'});
  const dialog=page.getByRole('dialog');

  await page.goto('/');
  await hud(page,'Telefon');await accountButton.click();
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
  await menu(page,'Hesabım');
  await dialog.getByRole('button',{name:'Çıkış yap'}).click();
  await expect(profile.getByText('Deniz Kaya')).toBeVisible();
  await hud(page,'Telefon');await accountButton.click();
  await dialog.getByLabel('E-posta').fill(email);
  await dialog.getByLabel('Parola').fill(password);
  await dialog.getByRole('button',{name:'Giriş yap'}).click();
  await dialog.getByRole('button',{name:'Oyuna devam et'}).click();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await expect(profile.getByText('16 yaş', {exact:false})).toBeVisible();

  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  await expect(page.locator('canvas')).toHaveAttribute('data-market-door', /,/);
  const coordinates=(await page.locator('canvas').getAttribute('data-market-door'))!;
  const [x,y]=coordinates.split(',').map(Number);
  if(info.project.name==='mobile') await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.getByRole('button',{name:/Markete gir/}).click({timeout:20000});
  const note=page.locator('.spot-note'), world=page.locator('.hot');
  // Shopping happens at the shelves: a far button walks there first.
  await world.getByRole('button',{name:'Su satın al'}).click();
  await expect(page.getByRole('progressbar',{name:'Su alınıyor'})).toBeVisible({timeout:15000});
  await expect(page.getByLabel('242 oyun parası')).toBeVisible();
  await page.screenshot({path:test.info().outputPath('market-purchase.png')});
  // Drinking takes time, is seen and can be given up without losing the bottle.
  await menu(page,'Çanta');
  await expect(dialog.getByText('Su +24 · Çantada 1')).toBeVisible();
  await dialog.getByRole('button',{name:'Su tüket'}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('progressbar',{name:'Su içiliyor'})).toBeVisible();
  await page.getByRole('button',{name:'Vazgeç'}).dispatchEvent('click');
  await menu(page,'Çanta');
  await dialog.getByRole('button',{name:'Su tüket'}).click();
  await page.waitForTimeout(1300);
  await page.screenshot({path:test.info().outputPath('drinking.png')});
  await expect(note).toHaveText('Su içildi',{timeout:10000});
  await menu(page,'Çanta');
  await expect(dialog.getByText('Çantanda tüketilebilir ürün yok.')).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await hud(page,'İhtiyaçlar');
  await expect(page.getByRole('meter',{name:'Su',exact:true})).toHaveAttribute('value',/^(92|91)$/);
  await page.getByRole('button',{name:'Bankayı aç'}).click();
  await dialog.getByLabel('Tutar (₺)',{exact:true}).fill('50,50');
  await dialog.getByRole('button',{name:'Para yatır'}).click();
  await expect(page.getByLabel('191,5 oyun parası')).toBeVisible({timeout:10000});
  await page.getByRole('button',{name:'Bankayı aç'}).click();
  await expect(dialog.getByText('₺ 50,5',{exact:true})).toBeVisible();
  await page.screenshot({path:test.info().outputPath('bank.png')});
  await dialog.getByLabel('Tutar (₺)',{exact:true}).fill('10,50');
  await dialog.getByRole('button',{name:'Para çek'}).click();
  await expect(page.getByLabel('202 oyun parası')).toBeVisible({timeout:10000});
  // §16: account number, credit score, term deposits and loans live on the same phone screen.
  await page.getByRole('button',{name:'Bankayı aç'}).click();
  await expect(dialog.getByText(/^PL( [0-9A-F]{4}){4}$/)).toBeVisible({timeout:10000});
  await expect(dialog.getByRole('region',{name:'Krediler'})).toContainText('Kredi notu ödeme geçmişinden gelir');
  await dialog.getByLabel('Mevduat tutarı (₺)').fill('20');
  await dialog.getByRole('button',{name:'Vadeli hesap aç'}).click();
  await expect(dialog.getByText('Vadeli hesap için tutar çok düşük.')).toBeVisible({timeout:10000});
  await dialog.getByLabel('Kredi türü').selectOption('vehicle');
  await expect(dialog.getByText('Taşıt kredisi, araç alırken otoparktaki galeriden kullanılır',{exact:false})).toBeVisible();
  await dialog.getByRole('region',{name:'Krediler'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:test.info().outputPath('finance.png')});
  await dialog.getByRole('button',{name:'Kapat'}).click();

  const shelves:Record<string,string>={Su:'İçecek rafı',Elma:'Meyve rafı',Sandviç:'Hazır gıda rafı'};
  const prices:Record<string,string>={Su:'₺ 8',Elma:'₺ 12',Sandviç:'₺ 22'};
  // The till has many choices, so they open as a list.
  const till=page.getByRole('group',{name:'Kasa'});
  async function openTill() {
    if(!await till.isVisible()) await world.getByRole('button',{name:/^Kasa · /}).click({timeout:15000});
    await expect(till).toBeVisible({timeout:15000});
  }
  async function atCheckout(name:string) {
    await openTill();
    await till.getByRole('button',{name,exact:true}).click({timeout:15000});
  }
  async function stockShelves(wrongFirst:boolean) {
    await atCheckout('Raf düzenleme');
    for(let placed=0;placed<3;placed++) {
      const product=(await page.getByText(/^Elindeki ürün:/).textContent({timeout:15000}))!.split(': ')[1];
      if(placed===0&&wrongFirst) {
        await world.getByRole('button',{name:Object.values(shelves).find(shelf=>shelf!==shelves[product])!}).click();
        await expect(note).toContainText('başka bir rafa ait',{timeout:15000});
      }
      await world.getByRole('button',{name:shelves[product]}).click();
      await expect(page.getByRole('progressbar',{name:`${product} yerleştiriliyor`})).toBeVisible({timeout:15000});
      if(placed===0) await page.screenshot({path:test.info().outputPath('stocking.png')});
      await expect(page.getByRole('progressbar',{name:`${product} yerleştiriliyor`})).toHaveCount(0,{timeout:10000});
    }
  }
  await stockShelves(true);
  await expect(page.getByLabel('217 oyun parası')).toBeVisible({timeout:15000});
  await expect(note).toContainText('₺ 15 · +10 XP');
  await atCheckout('Market kariyeri');
  await expect(dialog.getByLabel('Market deneyimi')).toHaveText('10 XP');
  await dialog.getByText('Son vardiyalar',{exact:true}).click();
  await expect(dialog.getByText('₺ 15 · +10 XP',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await openTill();
  await expect(till.getByRole('button',{name:'Fiyat etiketi kontrolü'})).toBeDisabled();
  await page.screenshot({path:test.info().outputPath('checkout.png')});
  await till.getByRole('button',{name:'Listeyi kapat'}).click();
  await stockShelves(false);
  await expect(page.getByLabel('232 oyun parası')).toBeVisible({timeout:15000});
  // A new title is asked for: the first one is certain once experience and competence are there.
  await menu(page,'Beceriler');
  await dialog.getByRole('button',{name:'Market terfisine başvur'}).click();
  await expect(dialog.getByText('Market · Market görevlisi',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await atCheckout('Fiyat etiketi kontrolü');
  for(let checked=0;checked<3;checked++) {
    const product=(await page.getByText(/^Sıradaki etiket:/).textContent({timeout:15000}))!.split(': ')[1];
    // Three prices and the catalogue: a list, opened anew after each choice.
    const tag=page.getByRole('group',{name:`${product} etiketi`});
    const openTag=()=>world.getByRole('button',{name:new RegExp(`^${product} etiketi · `)}).click({timeout:15000});
    await openTag();
    if(checked===0) {
      await expect(tag.getByRole('button',{name:'Katalog'})).toBeVisible({timeout:15000});
      await page.screenshot({path:test.info().outputPath('price-check.png')});
      await tag.getByRole('button',{name:'Katalog'}).click();
      await expect(dialog.getByRole('region',{name:'Market kataloğu'})).toContainText(`${product} ${prices[product]}`);
      await dialog.getByRole('button',{name:'Kapat'}).click();
      await openTag();
      const wrong=(await tag.getByRole('button',{name:/^₺/}).allTextContents()).find(label=>label!==prices[product])!;
      await tag.getByRole('button',{name:wrong,exact:true}).click();
      await expect(note).toContainText('katalog fiyatıyla eşleşmiyor',{timeout:15000});
      await openTag();
    }
    await tag.getByRole('button',{name:prices[product],exact:true}).click({timeout:15000});
    await expect(page.getByRole('progressbar',{name:'Etiket kontrol ediliyor'})).toBeVisible();
    await expect(page.getByRole('progressbar',{name:'Etiket kontrol ediliyor'})).toHaveCount(0,{timeout:10000});
  }
  await expect(page.getByLabel('253,6 oyun parası')).toBeVisible({timeout:15000});

  await page.reload();
  await expect(page.getByLabel('253,6 oyun parası')).toBeVisible();
  await hud(page,'İhtiyaçlar');
  await expect(page.getByRole('meter',{name:'Su',exact:true})).toHaveAttribute('value',/^(70|69|68)$/);
  await expect(page.getByRole('meter',{name:'Enerji',exact:true})).toHaveAttribute('value',/^(74|73|72)$/);
  await page.getByRole('button',{name:'Bankayı aç'}).click();
  await expect(dialog.getByText('₺ 40',{exact:true})).toBeVisible();
});
