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
  await page.addStyleTag({content:'.character-preview-stage{width:240px;height:235px}'});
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
  await page.addStyleTag({content:'.character-preview-stage{width:240px;height:235px}'});
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await page.getByRole('button',{name:'Hesabım'}).click();
  await expect(preview).toBeVisible();
  const restored=await preview.screenshot();
  // Compare the rendered pixels while allowing minor browser rasterization differences.
  const difference=await page.evaluate(async images=>{
    const pixels=await Promise.all(images.map(async source=>{
      const bitmap=new Image();
      bitmap.src='data:image/png;base64,'+source;
      await bitmap.decode();
      const canvas=document.createElement('canvas');
      canvas.width=bitmap.width;
      canvas.height=bitmap.height;
      const context=canvas.getContext('2d')!;
      context.drawImage(bitmap,0,0);
      return context.getImageData(0,0,canvas.width,canvas.height).data;
    }));
    const [first,second]=pixels;
    if(first.length!==second.length) return 1;
    return first.reduce((sum,channel,index)=>sum+Math.abs(channel-second[index]),0)/(first.length*255);
  },[selected.toString('base64'),restored.toString('base64')]);
  expect(difference).toBeLessThan(.02);
  const saved=await page.request.get('/api/session');
  expect((await saved.json()).character).toMatchObject({
    outfit:'sage',customization:{faceModel:'Erkek',face:'Köşeli',hair:'Uzun'},
  });
});
