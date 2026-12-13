import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};
const letters=()=>[...randomUUID().replace(/-/g,'').slice(0,6)].map(ch=>'abcdefghjklmnoprstuvyz'[parseInt(ch,16)]).join('');
async function join(who:Page,name:string) {
  expect((await who.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Social-browser-test-3'}})).status()).toBe(201);
  const created=await who.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}});
  expect(created.status()).toBe(201);
  await who.goto('/');
  await expect(who.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  return (await created.json()).character.id as string;
}

test('a player reports and blocks another, and a manager silences them',async({page,browser},info)=>{
  test.setTimeout(120_000);
  const context=await browser.newContext(info.project.use), rude=await context.newPage();
  const victim='Ayşe '+letters(), pest='Bora '+letters();
  const victimId=await join(page,victim), pestId=await join(rude,pest);
  const say=async()=>{await rude.getByRole('button',{name:'Gönder'}).click();};
  await rude.getByRole('button',{name:'Sohbet',exact:true}).click();
  await rude.getByRole('combobox',{name:'Kanal'}).selectOption('nearby');
  await page.getByRole('button',{name:'Sohbet',exact:true}).click();
  await page.getByRole('combobox',{name:'Kanal'}).selectOption('nearby');
  await expect(rude.getByRole('button',{name:'Gönder'})).toBeEnabled();
  await say();
  const log=page.getByRole('log');
  await page.getByRole('button',{name:`${pest} için seçenekler`}).click();
  await page.getByRole('button',{name:'Şikâyet et'}).click();
  await expect(page.getByRole('status').filter({hasText:'yöneticiye gönderildi'})).toBeVisible();
  await page.getByRole('button',{name:'Şikâyet et'}).click();
  await expect(page.getByRole('status').filter({hasText:'zaten şikâyet ettin'})).toBeVisible();
  await page.screenshot({path:info.outputPath('sikayet.png')});
  await page.getByRole('button',{name:'Engelle',exact:true}).click();
  await expect(log).not.toContainText(pest);
  await page.waitForTimeout(1600);
  await say();
  await expect(rude.getByRole('log').getByRole('listitem')).toHaveCount(2);
  const {rows}=await testDb().query('SELECT count(*) AS n FROM character_blocks WHERE blocker_id=$1 AND blocked_id=$2',[victimId,pestId]);
  expect(Number(rows[0].n)).toBe(1);
  await page.getByText('Engellediklerin (1)').click();
  await expect(page.getByRole('button',{name:`${pest} engelini kaldır`})).toBeVisible();
  // The blocked line never arrived: unblocking brings back only what was heard before.
  await page.getByRole('button',{name:`${pest} engelini kaldır`}).click();
  await expect(log.getByRole('listitem')).toHaveCount(1);

  // The manager sees the evidence and silences the sender.
  await testDb().query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[victimId]);
  try {
    await page.reload();
    await page.getByRole('button',{name:'Hesabım',exact:true}).click();
    const panel=page.getByRole('region',{name:'Moderasyon paneli'});
    const report=panel.locator(`[data-report="${pest}"]`);
    await expect(report.getByRole('list',{name:'Kanıt mesajları'})).toContainText('Merhaba!');
    await report.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('moderasyon.png')});
    await report.getByRole('button',{name:'1 saat sustur'}).click();
    await expect(panel.getByRole('button',{name:`${pest} susturmasını kaldır`})).toBeVisible();
    await page.waitForTimeout(1600);
    await say();
    await expect(rude.getByRole('alert').filter({hasText:'mesaj gönderemezsin'})).toBeVisible();
    await panel.getByRole('button',{name:`${pest} susturmasını kaldır`}).click();
    await expect(panel.getByRole('button',{name:`${pest} susturmasını kaldır`})).toHaveCount(0);
  } finally {
    await testDb().query('UPDATE users SET is_admin=false WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[victimId]);
    await context.close();
  }
});

test('adults write their own words and personal data stays in the box',async({page,browser},info)=>{
  test.setTimeout(90_000);
  const context=await browser.newContext(info.project.use), friend=await context.newPage();
  try {
    const writer=await join(page,'Cem '+letters()), reader=await join(friend,'Duru '+letters());
    // Two game years turn the sixteen-year-old newcomers into adults.
    await testDb().query('UPDATE characters SET born_year=born_year-2 WHERE id=ANY($1::uuid[])',[[writer,reader]]);
    for(const who of [page,friend]) {
      await who.reload();
      await who.getByRole('button',{name:'Sohbet',exact:true}).click();
      await who.getByRole('combobox',{name:'Kanal'}).selectOption('nearby');
      await expect(who.getByRole('button',{name:'Gönder'})).toBeEnabled({timeout:30_000});
    }
    const box=page.getByRole('textbox',{name:'Mesajın'}), send=page.getByRole('button',{name:'İlet'});
    await box.fill('beni 0532 123 45 67 ara');
    await send.click();
    await expect(page.getByRole('alert').filter({hasText:'numarası paylaşılamaz'})).toBeVisible();
    await expect(box).toHaveValue('beni 0532 123 45 67 ara');
    await box.fill('Akşam parkta buluşalım mı?');
    await send.click();
    await expect(box).toHaveValue('');
    await expect(friend.getByRole('log')).toContainText('Akşam parkta buluşalım mı?');
    await page.screenshot({path:info.outputPath('serbest-yazi.png')});
  } finally {await context.close();}
});
