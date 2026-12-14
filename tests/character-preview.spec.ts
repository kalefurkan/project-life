import {menu,hud} from './support';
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

  // The preview stands still for reduced motion, so its pixels can be compared.
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await hud(page,'Telefon');await accountButton.click();
  await expect(dialog.getByRole('heading',{name:'Mahalleye giriş'})).toBeVisible();
  await dialog.getByRole('button',{name:'Yeni hesap oluştur'}).click();
  await dialog.getByLabel('E-posta').fill(email);
  await dialog.getByLabel('Parola').fill(password);
  await dialog.getByRole('button',{name:'Kayıt ol'}).click();
  await expect(dialog.getByRole('heading',{name:'Karakterini oluştur'})).toBeVisible();
  await dialog.getByLabel('Ad ve soyad').fill('Çağla Işık');
  await page.addStyleTag({content:'.character-preview-stage{inset:auto!important;width:240px!important;height:235px!important}'});
  const preview=dialog.getByRole('img',{name:'Canlı 3B karakter önizlemesi'});
  await expect(preview).toBeVisible();
  const before=await preview.screenshot();
  await dialog.getByRole('radio',{name:'Erkek'}).check();
  expect((await preview.screenshot()).equals(before)).toBe(false);
  await dialog.getByRole('radio',{name:'Köşeli'}).check();
  await dialog.getByRole('tab',{name:'Saç'}).click();
  await dialog.getByRole('group',{name:'Saç modeli'}).getByRole('radio',{name:'Uzun'}).check();
  await dialog.getByRole('radio',{name:'Bıyık'}).check();
  await dialog.getByRole('tab',{name:'Kıyafet'}).click();
  await dialog.getByRole('radio',{name:'Adaçayı'}).check();
  await dialog.getByRole('button',{name:'Yüz',exact:true}).click();
  const selected=await preview.screenshot();
  expect(selected.equals(before)).toBe(false);
  await page.screenshot({path:test.info().outputPath('character.png')});
  await dialog.getByRole('button',{name:'Mahalleye katıl'}).click();
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await expect(dialog).toHaveCount(0);

  await page.reload();
  await page.addStyleTag({content:'.character-preview-stage{inset:auto!important;width:240px!important;height:235px!important}'});
  await expect(profile.getByText('Çağla Işık')).toBeVisible();
  await menu(page,'Hesabım');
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
    outfit:'sage',customization:{faceModel:'Erkek',face:'Köşeli',hair:'Uzun',beard:'Bıyık'},
  });
});
