import {hud} from './support';
import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function enterBarber(page:Page,mobile:boolean) {
  const canvas=page.locator('canvas');
  await expect(canvas).toHaveAttribute('data-barber-door',/,/);
  // On a narrow screen the door can sit under the camera buttons; a player turns the camera until it is free.
  const door=async()=>(await canvas.getAttribute('data-barber-door'))!.split(',').map(Number);
  const free=async()=>{const [x,y]=await door();return page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.tagName==='CANVAS',[x,y]);};
  for(let turn=0;turn<4&&!await free();turn++) {await hud(page,'Kamera');await page.getByRole('button',{name:'Kamerayı döndür'}).click();await page.waitForTimeout(900);}
  const [x,y]=await door();
  if(mobile) await page.touchscreen.tap(x,y);
  else await page.mouse.click(x,y);
  await page.getByRole('button',{name:/Berbere gir/}).click({timeout:20000});
  await expect(page.locator('main')).toHaveAttribute('data-zone','barber');
}

test('enter the barbershop, resume a haircut and collect the service fee',async({page},info)=>{
  test.setTimeout(150000);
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
  const note=page.locator('.spot-note'), chair=page.locator('[data-spot=chair]'), dialog=page.getByRole('dialog');
  const use=(name:string)=>chair.getByRole('button',{name,exact:true}).click({timeout:15000});
  await use('Müşteri koltuğu');
  await use('Müşteriyi karşıla');
  await expect(chair.getByText('Mert · NPC')).toBeVisible({timeout:10000});
  await use('Geçişli kesim');
  await expect(note).toContainText('müşterinin isteğiyle eşleşmiyor',{timeout:10000});
  await use('Klasik kesim');
  await use('Makas');
  await expect(note).toContainText('başka bir alet',{timeout:10000});
  await use('Tarak');
  await expect(page.getByRole('progressbar',{name:'Tarak kullanılıyor'})).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({path:info.outputPath('haircut.png')});
  await expect(note).toContainText('Bu aşama tamam',{timeout:10000});

  await page.reload();
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  // The server remembers the character inside the shop, so the reload does not repeat the walk.
  await expect(page.locator('main')).toHaveAttribute('data-zone','barber',{timeout:20000});
  await chair.getByRole('button').first().click();
  await expect(chair.getByText('Saç uçlarını eşit kes.')).toBeVisible();
  await use('Makas');
  await expect(chair.getByText('Kısa bölgeleri ve çizgileri düzelt.')).toBeVisible({timeout:10000});
  await use('Saç makinesi');
  await expect(note).toContainText('₺ 28 · +14 XP',{timeout:15000});
  await use('Berber bilgisi');
  await expect(dialog.getByLabel('Berber deneyimi')).toHaveText('14 XP');
  await expect(page.getByLabel('278 oyun parası')).toBeVisible();
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:/Dışarı çık/}).click();
  await expect(page.locator('main')).toHaveAttribute('data-zone','district');
});
