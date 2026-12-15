import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {credit,menu,testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};
const letters=()=>[...randomUUID().replace(/-/g,'').slice(0,6)].map(ch=>'abcdefghjklmnoprstuvyz'[parseInt(ch,16)]).join('');
async function join(who:Page,name:string) {
  expect((await who.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Contract-browser-test-3'}})).status()).toBe(201);
  const created=await who.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}});
  expect(created.status()).toBe(201);
  await who.goto('/');
  await expect(who.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  return (await created.json()).character.id as string;
}
const bank=async(id:string)=>Number((await testDb().query('SELECT bank_balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);

test('two friends make a contract: escrow on acceptance, payment on confirmation',async({page,browser},info)=>{
  test.setTimeout(150_000);
  const context=await browser.newContext(info.project.use), other=await context.newPage();
  try {
    const first='Ece '+letters(), second='Mert '+letters();
    const firstId=await join(page,first), secondId=await join(other,second);
    expect((await page.request.post('/api/social/action',{headers:write,data:{kind:'friend',target:secondId}})).status()).toBe(200);
    expect((await other.request.post('/api/social/action',{headers:write,data:{kind:'friend',target:firstId}})).status()).toBe(200);
    await credit(await headersOf(page),20_000);
    expect((await page.request.post('/api/life/action',{headers:write,data:{requestId:randomUUID(),kind:'deposit',amountMinor:20_000}})).status()).toBe(200);
    const start=await bank(firstId);

    await menu(page,'Sözleşmeler');
    const form=page.getByRole('form',{name:'Yeni sözleşme teklifi'});
    await form.getByLabel('Kiminle').selectOption({label:second});
    await form.getByLabel('Başlık').fill('Duvar boyama');
    await form.getByLabel('Ne yapılacak').fill('Oturma odası iki kat boya');
    await form.getByLabel('Tutar (₺)').fill('50');
    await form.getByRole('button',{name:'Teklif gönder'}).click();
    await expect(page.getByRole('status')).toContainText('Teklif gönderildi');
    await expect(page.getByRole('region',{name:'Sözleşme Duvar boyama'})).toContainText('Teklif bekliyor');

    await menu(other,'Sözleşmeler');
    const card=other.getByRole('region',{name:'Sözleşme Duvar boyama'});
    await card.getByRole('button',{name:'Kabul et'}).click();
    await expect(card).toContainText('Devam ediyor');
    expect(await bank(firstId)).toBe(start-5_000);          // the money is in escrow, not with the worker
    await card.getByRole('button',{name:'Teslim ettim'}).click();
    await expect(card).toContainText('Teslim edildi');

    await page.reload();await menu(page,'Sözleşmeler');
    const mine=page.getByRole('region',{name:'Sözleşme Duvar boyama'});
    const workerBefore=await bank(secondId);
    await mine.getByRole('button',{name:'Onayla ve öde'}).click();
    await expect(mine).toContainText('Tamamlandı');
    expect(await bank(secondId)).toBe(workerBefore+5_000);
    await page.screenshot({path:info.outputPath('sozlesme.png')});
  } finally {await context.close();}
});
async function headersOf(page:Page) {
  const cookies=await page.context().cookies();
  return {cookie:cookies.map(c=>`${c.name}=${c.value}`).join('; ')};
}
