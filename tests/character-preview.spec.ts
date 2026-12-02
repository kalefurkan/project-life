import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('character preview updates and the saved model survives reload',async({page})=>{
  test.setTimeout(90000);
  const email=`${randomUUID()}@example.test`;
  const password='Local-browser-passphrase-5';
  const accountButton=page.getByRole('button',{name:'Hesap',exact:true});
  const profile=page.getByRole('region',{name:'Karakter profili'});
  const dialog=page.getByRole('dialog');

  await page.goto('/');
  await accountButton.click();
  await expect(dialog.getByRole('heading',{name:'Mahalleye giriş'})).toBeVisible();
  await dialog.getByRole('button',{name:'Yeni hesap oluştur'}).click();
  await dialog.getByLabel('E-posta').fill(email);
  await dialog.getByLabel('Parola').fill(password);
  await dialog.getByRole('button',{name:'Kayıt ol'}).click();
  await expect(dialog.getByRole('heading',{name:'Karakterini oluştur'})).toBeVisible();
  await dialog.getByLabel('Ad ve soyad').fill('Çağla Işık');
  const preview=dialog.getByRole('img',{name:'Canlı 3B karakter önizlemesi'});
  await expect(preview).toBeVisible();
  const before=await preview.screenshot();
  await dialog.getByLabel('Yüz modeli').selectOption('Erkek');
  expect((await preview.screenshot()).equals(before)).toBe(false);
  await dialog.getByLabel('Yüz şekli').selectOption('Köşeli');
  await dialog.getByLabel('Saç modeli').selectOption('Uzun');
  await dialog.getByRole('radio',{name:'Adaçayı'}).check();
  const selected=await preview.screenshot();
  expect(selected.equals(before)).toBe(false);
  await page.screenshot({path:test.info().outputPath('character.png')});
  await dialog.getByRole('button',{name:'Mahalleye katıl'}).click();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await expect(dialog).toHaveCount(0);

  await page.reload();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await page.getByRole('button',{name:'Hesabım'}).click();
  await expect(preview).toBeVisible();
  expect((await preview.screenshot()).equals(selected)).toBe(true);
  const saved=await page.request.get('/api/session');
  expect((await saved.json()).character).toMatchObject({
    outfit:'sage',customization:{faceModel:'Erkek',face:'Köşeli',hair:'Uzun'},
  });
});
