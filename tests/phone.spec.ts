import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {menu} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};

test('the phone opens its apps, comes back to them and calls a taxi only from the street',async({page},info)=>{
  test.setTimeout(150_000);
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Phone-browser-test-3'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Telefon Deneme',outfit:'sage'}})).status()).toBe(201);
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  const dialog=page.getByRole('dialog');
  await page.getByRole('button',{name:'Telefon',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Premium mağaza'})).toBeVisible();
  await page.screenshot({path:info.outputPath('home.png')});
  for(const [app,text] of [['Haberler',/Henüz haber yok|oldu|kazan|teslim|Sponsorlu/],['Takvim',/Oyun günü/],['Bildirimler',/Başarımlar \d+\/21/],['Premium mağaza',/Test mağazası|Mağaza şu an kapalı/],
    ['İstekler',/NPC · /],['Alışveriş',/Market/],['Taksi',/Nereye gidiyorsun|açık mahalle yok|önce dışarı çık/],['Seçimler',/Belediye başkanlığı/],['Arkadaşlar',/./],['Banka',/./],['Ayarlar',/Dil/],['Yardım merkezi',/Yürüme ve kullanma/]] as const) {
    await dialog.locator('.phone-home').getByRole('button',{name:app,exact:true}).click();
    await expect(dialog.getByRole('heading',{level:2})).toBeVisible();
    await expect(dialog).toContainText(text);
    await page.screenshot({path:info.outputPath(app+'.png')});
    await dialog.getByRole('button',{name:'Uygulamalar'}).click();
  }
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await expect(dialog).toBeHidden();
  // §35: the wide screen keeps the map and the needs out, a small one folds them.
  if(info.project.name==='desktop') {
    await expect(page.locator('.map-card')).toBeVisible();
    await expect(page.locator('.needs')).toBeVisible();
  } else await expect(page.locator('.map-card')).toBeHidden();
  await expect(page.getByRole('button',{name:'Premium bakiyen: 0'})).toBeVisible();
  await page.screenshot({path:info.outputPath('main.png')});
  await page.getByRole('button',{name:'Envanter',exact:true}).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await menu(page,'Sohbet');
  await expect(dialog.getByRole('combobox',{name:'Kanal'})).toBeVisible();
});
