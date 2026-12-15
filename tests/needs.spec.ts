import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {activitySpots} from '../packages/world-system/src/index';
import {place,testDb,hud} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('a tired character sees the warning, walks to the bench and showers at home',async({page},info)=>{
  const write={'X-Life-Request':'1'};
  const registration=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Needs-browser-test-5'}});
  const created=await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}});
  const cookie=String(registration.headers()['set-cookie']).split(';')[0];
  await testDb().query('UPDATE life_state SET stress=80,hygiene=20 WHERE character_id=$1',[(await created.json()).character.id]);
  await page.goto('/');
  const meter=(name:string)=>page.getByRole('meter',{name,exact:true});
  await expect(page.getByText('Mahalle yükleniyor…')).toHaveCount(0,{timeout:20000});
  // On a narrow screen the needs panel sits behind its logo.
  await hud(page,'İhtiyaçlar');
  await expect(meter('Stres')).toHaveAttribute('value','80');
  await expect(meter('Hijyen')).toBeVisible();
  await expect(meter('Mutluluk')).toHaveCount(0);
  await page.screenshot({path:info.outputPath('needs-hud.png')});
  const dialog=page.getByRole('dialog');
  await hud(page,'İhtiyaçlar');await page.getByRole('button',{name:'Tüm ihtiyaçlar'}).click();
  await expect(dialog.getByRole('meter')).toHaveCount(9);
  await page.screenshot({path:info.outputPath('needs-panel.png')});
  await dialog.getByRole('button',{name:'Park · bank konumuna yürü'}).click();
  await page.getByRole('button',{name:'Bankta dinlen',exact:true}).click({timeout:20000});
  await page.screenshot({path:info.outputPath('bench.png')});
  // The bar counts down above the bench and the activity ends without another click.
  await expect(page.getByRole('progressbar',{name:'Bankta dinlen'})).toBeVisible();
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(2500);
  await page.screenshot({path:info.outputPath('bench-bar.png')});
  await expect(page.getByText('Bankta dinlen: tamamlandı')).toBeVisible({timeout:15000});
  await expect(page.getByRole('progressbar',{name:'Bankta dinlen'})).toHaveCount(0);
  await hud(page,'İhtiyaçlar');await page.getByRole('button',{name:'Tüm ihtiyaçlar'}).click();
  await expect(dialog.getByRole('meter',{name:'Stres',exact:true})).toHaveAttribute('value','62');
  await dialog.getByRole('button',{name:'Kapat'}).click();

  // At home: the place survives a reload, the shower is reachable on foot and works.
  await page.goto('about:blank');
  await page.waitForTimeout(800);
  await place({cookie},{zone:'lodging',x:0,z:2.4});
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-zone','lodging',{timeout:20000});
  await hud(page,'İhtiyaçlar');await page.getByRole('button',{name:'Tüm ihtiyaçlar'}).click();
  await dialog.getByRole('button',{name:'Konaklama · duş konumuna yürü'}).click();
  await expect(page.getByRole('button',{name:'Duş al',exact:true})).toBeVisible({timeout:15000});
  await page.screenshot({path:info.outputPath('shower.png')});
  // Starting from the panel closes it, so the animation is seen.
  await hud(page,'İhtiyaçlar');await page.getByRole('button',{name:'Tüm ihtiyaçlar'}).click();
  await dialog.getByRole('button',{name:'Başla'}).click();
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(2500);
  await page.screenshot({path:info.outputPath('shower-bar.png')});
  await page.getByRole('button',{name:'Vazgeç'}).click();
  await page.getByRole('button',{name:'Duş al',exact:true}).click();
  await expect(page.getByText('Duş al: tamamlandı')).toBeVisible({timeout:15000});
  await hud(page,'İhtiyaçlar');await page.getByRole('button',{name:'Tüm ihtiyaçlar'}).click();
  await expect(dialog.getByRole('meter',{name:'Hijyen',exact:true})).toHaveAttribute('value','80');
  expect(Number(await page.locator('main').getAttribute('data-x'))).toBeGreaterThan(activitySpots.shower.x-1.1);
  const net=await page.evaluate(()=>(window as unknown as {__moveNet:{corrections:number}}).__moveNet);
  expect(net.corrections).toBe(0);
});
