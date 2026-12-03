import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {place} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('the skills panel lists twenty skills and a study session in the room raises one',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Skills-browser-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  await place({cookie:String(registered.headers()['set-cookie']).split(';')[0]},{zone:'lodging',x:0,z:1});
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  await expect(page.locator('main')).toHaveAttribute('data-zone','lodging');
  await page.getByRole('button',{name:'Beceriler',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByRole('button',{name:/, seviye /})).toHaveCount(20);
  await dialog.getByRole('button',{name:'Hukuk bilgisi, seviye 1'}).click();
  await dialog.getByRole('button',{name:/^Çalış ·/}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('progressbar',{name:'Hukuk bilgisi çalışması'})).toBeVisible();
  await expect(page.getByText('Çalışma tamamlandı')).toBeVisible({timeout:25000});
  await page.getByRole('button',{name:'Beceriler',exact:true}).click();
  await dialog.getByRole('button',{name:/^Hukuk bilgisi, seviye/}).click();
  await expect(dialog.getByRole('region',{name:'Seçili beceri'})).toContainText('8 / 12 XP');
  await expect(dialog.getByRole('button',{name:'Market terfisine başvur'})).toBeDisabled();
  await page.screenshot({path:info.outputPath('skills.png')});
  await dialog.getByRole('button',{name:'Kapat'}).click();
  // Every bottom button stays inside the screen.
  for(const button of await page.locator('footer button').all()) {
    const box=(await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  await page.screenshot({path:info.outputPath('dock.png')});
});
