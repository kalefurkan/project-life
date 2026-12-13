import {hud} from './support';
import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function enterOffice(page:Page,mobile:boolean) {
  await hud(page,'Harita');await page.getByRole('button',{name:'Haritayı aç'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Ofise yürü'}).click();
  const enter=page.getByRole('button',{name:/Ofise gir/});
  await expect(enter).toBeEnabled({timeout:25000});
  if(mobile) await enter.tap(); else await page.keyboard.press('e');
  await expect(page.locator('main')).toHaveAttribute('data-zone','office');
}

test('enter the office, classify incoming documents and complete a shift',async({page},info)=>{
  test.setTimeout(150000);
  const headers={'X-Life-Request':'1'};
  expect((await page.request.post('/api/register',{headers,data:{email:`${randomUUID()}@example.test`,password:'Office-browser-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  await enterOffice(page,info.project.name==='mobile');
  await page.screenshot({path:info.outputPath('office.png')});
  const note=page.locator('.spot-note'), desk=page.locator('[data-spot=desk]'), dialog=page.getByRole('dialog');
  await desk.getByRole('button',{name:'Çalışma masası'}).click();
  await desk.getByRole('button',{name:'Gelen evrakları sınıflandır'}).click({timeout:15000});
  const documentFolder:Record<string,string>={'Fatura':'Mali işler','İş başvurusu':'İnsan kaynakları','Duyuru':'Yönetim'};
  for(const index of [0,1,2]) {
    const document=(await page.getByText(/^Elindeki belge:/).textContent({timeout:15000}))!.split(': ')[1];
    await page.locator('.hot').getByRole('button',{name:documentFolder[document],exact:true}).click();
    const bar=page.getByRole('progressbar',{name:`${document} dosyalanıyor`});
    await expect(bar).toBeVisible({timeout:15000});
    if(index===0) await page.screenshot({path:info.outputPath('office-documents.png')});
    await expect(bar).toHaveCount(0,{timeout:10000});
  }
  await expect(note).toContainText('₺ 22 · +12 XP',{timeout:15000});
  await desk.getByRole('button').first().click();
  await desk.getByRole('button',{name:'Ofis bilgisi'}).click({timeout:15000});
  await expect(dialog.getByLabel('Ofis deneyimi')).toHaveText('12 XP');
  await expect(page.getByLabel('272 oyun parası')).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:'Dışarı çık'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-zone','district');
});
