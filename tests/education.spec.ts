import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {portals} from '../packages/world-system/src/index';
import {place,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('a player walks into the course building, studies, passes the exam and owns the certificate',async({page},info)=>{
  test.setTimeout(150000);
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Education-browser-5'}});
  const made=await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}});
  const id=(await made.json()).character.id as string;
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await place({cookie:String(registered.headers()['set-cookie']).split(';')[0]},{zone:'district',x:portals.jobs.outside.x,z:portals.jobs.outside.z});
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  await page.getByRole('button',{name:'İş Bulma Merkezi: içeri gir'}).click();
  await expect(page.locator('main')).toHaveAttribute('data-zone','jobs');
  await page.getByRole('button',{name:'Eğitimler'}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Temel iş güvenliği ayrıntıları'}).click();
  await dialog.getByRole('button',{name:/^Kaydol/}).click();
  for(let i=0;i<2;i++) {
    await dialog.getByRole('button',{name:/^Derse başla/}).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('progressbar',{name:'Temel iş güvenliği'})).toBeVisible();
    if(!i) {await page.waitForTimeout(4000);await page.screenshot({path:info.outputPath('lesson.png')});}
    await expect(page.getByText('Ders tamamlandı')).toBeVisible({timeout:30000});
    await page.getByRole('button',{name:'Eğitimler'}).click();
    await dialog.getByRole('button',{name:'Temel iş güvenliği ayrıntıları'}).click();
    await expect(dialog.getByText(`${i+1}/2 ders`).first()).toBeVisible();
  }
  await expect(dialog.getByRole('list',{name:'Ders notları'}).getByRole('listitem')).toHaveCount(4);
  await page.screenshot({path:info.outputPath('course.png')});
  await dialog.getByRole('button',{name:'Sınava gir'}).click();
  for(const answer of ['Her zaman','Dizleri bükerek','112','İş durdurulur, bildirilir']) await dialog.getByText(answer,{exact:true}).click();
  await page.screenshot({path:info.outputPath('exam.png')});
  await dialog.getByRole('button',{name:'Sınavı bitir'}).click();
  await expect(dialog.getByRole('list',{name:'Belgelerim'})).toContainText('İş güvenliği sertifikası · sınav 4/4');
  await expect(dialog.getByText('Bu belge sende var.')).toBeVisible();
  const overflow=await dialog.evaluate(node=>node.scrollWidth-node.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const {rows:[row]}=await testDb().query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[id]);
  expect(Number(row.b)).toBe(22500);
  await dialog.getByRole('button',{name:'Kapat'}).click();
  for(const campus of ['school','university','police'] as const) {
    await place({cookie:String(registered.headers()['set-cookie']).split(';')[0]},{zone:campus,...portals[campus].spawn});
    await page.goto('about:blank');await page.waitForTimeout(600);
    await place({cookie:String(registered.headers()['set-cookie']).split(';')[0]},{zone:campus,...portals[campus].spawn});
    await page.goto('/');
    await expect(page.locator('main')).toHaveAttribute('data-zone',campus);
    await page.waitForTimeout(1500);
    await page.screenshot({path:info.outputPath(campus+'.png')});
  }
  expect(errors).toEqual([]);
});
