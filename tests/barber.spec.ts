import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function enterBarber(page:Page,mobile:boolean) {
  const canvas=page.locator('canvas');
  await expect(canvas).toHaveAttribute('data-barber-door',/,/);
  const [x,y]=(await canvas.getAttribute('data-barber-door'))!.split(',').map(Number);
  if(mobile) await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.getByRole('button',{name:/Berbere gir/}).click({timeout:20000});
  await expect(page.locator('main')).toHaveAttribute('data-zone','barber');
}

test('enter the barbershop, resume a haircut and collect the service fee',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{
    headers:write,data:{email:`${randomUUID()}@example.test`,password:'Barber-browser-test-5'},
  });
  expect(registration.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  const mobile=info.project.name==='mobile';
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  await enterBarber(page,mobile);
  await page.screenshot({path:info.outputPath('barbershop.png')});
  await page.getByRole('button',{name:'Müşteri koltuğu'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Müşteriyi karşıla'}).click();
  await expect(dialog.getByText('Mert · NPC')).toBeVisible();
  await dialog.getByRole('button',{name:'Geçişli kesim'}).click();
  await expect(dialog.getByRole('alert')).toContainText('müşterinin isteğiyle eşleşmiyor');
  await dialog.getByRole('button',{name:'Klasik kesim'}).click();
  const progress=dialog.locator('progress');
  await expect(progress).toHaveAttribute('value','0');
  await dialog.getByRole('button',{name:'Makas'}).click();
  await expect(dialog.getByRole('alert')).toContainText('başka bir alet');
  await dialog.getByRole('button',{name:'Tarak'}).click();
  await expect(progress).toHaveAttribute('value','1');
  await page.screenshot({path:info.outputPath('haircut.png')});

  await page.reload();
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  // The server remembers the character inside the shop, so the reload does not repeat the walk.
  await expect(page.locator('main')).toHaveAttribute('data-zone','barber',{timeout:20000});
  await page.getByRole('button',{name:'Müşteri koltuğu'}).click();
  await expect(progress).toHaveAttribute('value','1');
  await dialog.getByRole('button',{name:'Makas'}).click();
  await expect(progress).toHaveAttribute('value','2');
  await dialog.getByRole('button',{name:'Saç makinesi'}).click();
  await expect(progress).toHaveAttribute('value','3');
  await dialog.getByRole('button',{name:'Kesimi bitir'}).click({timeout:12000});
  await expect(dialog.getByRole('status')).toContainText('₺ 28 · +14 XP');
  await expect(dialog.getByLabel('Berber deneyimi')).toHaveText('14 XP');
  await expect(page.getByLabel('278 oyun parası')).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:/Dışarı çık/}).click();
  await expect(page.locator('main')).toHaveAttribute('data-zone','district');
});
