import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {testDb} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
const write={'X-Life-Request':'1'};
const letters=()=>[...randomUUID().replace(/-/g,'').slice(0,6)].map(ch=>'abcdefghjklmnoprstuvyz'[parseInt(ch,16)]).join('');
async function join(who:Page,name:string) {
  expect((await who.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Friend-browser-test-3'}})).status()).toBe(201);
  const created=await who.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}});
  expect(created.status()).toBe(201);
  await who.goto('/');
  await expect(who.locator('main')).toHaveAttribute('data-registered','true',{timeout:30_000});
  return (await created.json()).character.id as string;
}
const openChat=async(who:Page)=>{
  await who.getByRole('button',{name:'Sohbet',exact:true}).click();
  await who.getByRole('combobox',{name:'Kanal'}).selectOption('nearby');
  await expect(who.getByRole('button',{name:'Gönder'})).toBeEnabled({timeout:30_000});
};
const act=(who:Page,data:object)=>who.request.post('/api/social/action',{headers:write,data});

test('two players become friends, follow and write privately',async({page,browser},info)=>{
  test.setTimeout(150_000);
  const context=await browser.newContext(info.project.use), other=await context.newPage();
  const strangerContext=await browser.newContext(info.project.use), stranger=await strangerContext.newPage();
  try {
    const first='Ece '+letters(), second='Mert '+letters();
    const firstId=await join(page,first), secondId=await join(other,second), strangerId=await join(stranger,'Okan '+letters());
    // Nobody writes privately without being friends.
    expect((await act(page,{kind:'message',target:secondId,phrase:0})).status()).toBe(409);

    await openChat(page);await openChat(other);
    await other.getByRole('button',{name:'Gönder'}).click();
    await page.getByRole('button',{name:`${second} için seçenekler`}).click();
    const card=page.getByRole('region',{name:'Oyuncu seçenekleri'});
    await expect(card).toContainText('mahallesinden · 0 arkadaş · 0 takipçi');
    await card.getByRole('button',{name:'Takip et'}).click();
    await expect(card).toContainText('1 takipçi');
    await card.getByRole('button',{name:'Arkadaş ekle'}).click();
    await expect(card.getByRole('button',{name:'İsteği geri çek'})).toBeVisible();

    await other.getByText(/^Arkadaşlar \(0\) · 1 yeni/).click({timeout:15_000});
    await other.getByRole('button',{name:`${first} profilini aç`}).click();
    await other.getByRole('button',{name:'İsteği kabul et'}).click();
    await expect(other.getByRole('button',{name:'Arkadaşlıktan çıkar'})).toBeVisible();

    await card.getByRole('button',{name:'Mesaj yaz'}).click({timeout:15_000});
    await page.getByRole('button',{name:'Hazır mesajı yolla'}).click();
    await expect(page.getByRole('log',{name:'Özel mesajlar'})).toContainText('Sen Merhaba!');
    await other.getByRole('button',{name:`${first} ile mesajlaş`}).click();
    await expect(other.getByRole('log',{name:'Özel mesajlar'})).toContainText('Merhaba!');
    // Sixteen-year-olds get no free text, neither in the window nor through the address behind it.
    await expect(page.getByRole('textbox',{name:'Özel mesajın'})).toHaveCount(0);
    expect((await act(page,{kind:'message',target:secondId,text:'selam'})).status()).toBe(409);

    // As adults they write their own words, still without personal data.
    await testDb().query('UPDATE characters SET born_year=born_year-2 WHERE id=ANY($1::uuid[])',[[firstId,secondId]]);
    expect((await act(page,{kind:'message',target:secondId,text:'numaram 0532 123 45 67'})).status()).toBe(409);
    await page.reload();await openChat(page);
    await page.getByText(/^Arkadaşlar \(1\)/).click();
    await page.getByRole('button',{name:`${second} ile mesajlaş`}).click();
    await page.waitForTimeout(1600);
    await page.getByRole('textbox',{name:'Özel mesajın'}).fill('Akşam parka gelir misin?');
    await page.getByRole('button',{name:'Özel mesajı yolla'}).click();
    await expect(other.getByRole('log',{name:'Özel mesajlar'})).toContainText('Akşam parka gelir misin?',{timeout:15_000});
    await page.getByRole('region',{name:/özel mesajlar/}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('ozel-mesaj.png')});

    // An adult and a sixteen-year-old cannot become friends.
    const refused=await act(page,{kind:'friend',target:strangerId});
    expect([refused.status(),(await refused.json()).code]).toEqual([409,'AGE_GROUP']);

    // Private messages are evidence, and blocking ends the friendship and the follow.
    expect((await act(other,{kind:'report',target:firstId,reason:'harassment'})).status()).toBe(200);
    const {rows:[report]}=await testDb().query('SELECT evidence FROM abuse_reports WHERE reporter_id=$1',[secondId]);
    expect(JSON.stringify(report.evidence)).toContain('Akşam parka gelir misin?');
    expect((await act(other,{kind:'block',target:firstId})).status()).toBe(200);
    expect((await (await page.request.get('/api/social')).json())).toMatchObject({friends:[],following:[]});
    expect((await act(page,{kind:'friend',target:secondId})).status()).toBe(409);
  } finally {await context.close();await strangerContext.close();}
});

test('friends set up a group and talk in its channel wherever they stand',async({page,browser},info)=>{
  test.setTimeout(120_000);
  const context=await browser.newContext(info.project.use), other=await context.newPage();
  try {
    const first='Lale '+letters(), second='Naz '+letters();
    const firstId=await join(page,first), secondId=await join(other,second);
    expect((await act(page,{kind:'friend',target:secondId})).status()).toBe(200);
    expect((await act(other,{kind:'friend',target:firstId})).status()).toBe(200);
    await openChat(page);await openChat(other);
    await page.getByText(/^Gruplarım \(0\)/).click();
    await page.getByRole('button',{name:'Grup kur'}).click();
    const group=page.getByRole('region',{name:`${first} grubu`});
    await group.getByRole('button',{name:'Davet et'}).click();
    await other.getByText(/^Gruplarım \(0\) · 1 davet/).click({timeout:15_000});
    await other.getByRole('button',{name:'Daveti kabul et'}).click();
    await expect(other.getByRole('button',{name:'Gruptan ayrıl'})).toBeVisible();
    for(const who of [page,other]) await who.getByRole('combobox',{name:'Kanal'}).selectOption({label:`Grup · ${first} grubu`},{timeout:15_000});
    await page.getByRole('button',{name:'Gönder'}).click();
    await expect(other.getByRole('log',{name:'Sohbet mesajları'})).toContainText('Merhaba!');
    await group.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('grup.png')});
    // Removed members lose the channel.
    await group.getByRole('button',{name:`${second} adlı üyeyi çıkar`}).click();
    await expect(other.getByRole('combobox',{name:'Kanal'})).toHaveValue('nearby',{timeout:15_000});
  } finally {await context.close();}
});

test('a followed player announces an event and both turn up',async({page,browser},info)=>{
  test.setTimeout(120_000);
  const context=await browser.newContext(info.project.use), other=await context.newPage();
  try {
    const host='Pelin '+letters();
    const hostId=await join(page,host), guestId=await join(other,'Sarp '+letters());
    expect((await act(other,{kind:'follow',target:hostId})).status()).toBe(200);
    await openChat(page);await openChat(other);
    await page.getByText(/^Etkinlikler \(/).click();
    await page.getByRole('combobox',{name:'Etkinlik yeri'}).selectOption('cafe');
    await page.getByRole('combobox',{name:'Başlangıç'}).selectOption('0');
    await page.getByRole('combobox',{name:'Etkinlik başlığı'}).selectOption({label:'Kahve sohbeti'});
    await page.getByRole('button',{name:'Etkinlik düzenle'}).click();
    await expect(page.getByRole('status').filter({hasText:'duyuruldu'})).toBeVisible();
    // The follower is told, and only presence at the café counts.
    await other.getByText(/^Etkinlikler \(\d+\) · \d+ yeni/).click({timeout:15_000});
    const card=other.getByRole('region',{name:'Kahve sohbeti etkinliği'}).filter({hasText:host});
    await card.getByRole('button',{name:'Katıl',exact:true}).click();
    await expect(card).toContainText('2 katılımcı');
    const far=await other.request.post('/api/social/event',{headers:write,data:{kind:'arrive',event:(await testDb().query('SELECT id FROM social_events WHERE host_id=$1',[hostId])).rows[0].id}});
    expect([far.status(),(await far.json()).code]).toEqual([409,'WRONG_PLACE_EVENT']);
    await card.getByRole('button',{name:'Oraya git'}).click();
    // The walk ends at the door; going in is the player's own step.
    await other.getByRole('button',{name:/içeri gir|kafeye gir|^kafe/i}).first().click({timeout:45_000});
    await expect(other.locator('main')).toHaveAttribute('data-zone','w_cafe',{timeout:20_000});
    await openChat(other);
    await other.getByText(/^Etkinlikler \(/).click();
    await expect(async()=>{
      await card.getByRole('button',{name:'Buradayım'}).click({timeout:2000});
      await expect(card).toContainText('Katıldın.',{timeout:2000});
    }).toPass({timeout:45_000});
    await card.scrollIntoViewIfNeeded();
    await other.screenshot({path:info.outputPath('etkinlik.png')});
    await page.getByRole('button',{name:'Etkinliği iptal et'}).click();
    await expect(card).toHaveCount(0,{timeout:15_000});
  } finally {await context.close();}
});
