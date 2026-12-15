import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {portals,spotOf,workRooms,workplaces} from '../packages/world-system/src/index';
import {miniNames,miniOf,professions,shiftsOf,type Mini} from '../packages/game-config/src/index';
import {makeMini} from '../apps/game-server/src/minis';
import {place,teach,testDb,menu} from './support';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');
async function enter(page:import('@playwright/test').Page,at:Parameters<typeof place>[1]) {
  const write={'X-Life-Request':'1'};
  const registered=await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Work-browser-test-5'}});
  expect(registered.status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  const headers={cookie:String(registered.headers()['set-cookie']).split(';')[0]};
  await place(headers,at);
  page.on('pageerror',error=>{throw error;});
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-zone',at.zone);
  return headers;
}
type Page=import('@playwright/test').Page;
const kindOf=(p:(typeof professions)[string])=>(key:string)=>spotOf(p.workplace,key).spot.kind;
const work=async(page:Page)=>(await page.request.get('/api/work')).json();
async function move(page:Page,headers:{cookie:string},at:Parameters<typeof place>[1]) {
  await page.goto('about:blank');
  await place(headers,at);
  await page.goto('/');
}
/** Plays the open mini task the way a person does: by its buttons. */
async function play(page:Page,id:string) {
  const dialog=page.getByRole('dialog'), {view,answer}=(await testDb().query('SELECT mini FROM profession_duties WHERE id=$1',[id])).rows[0].mini as ReturnType<typeof makeMini>;
  if(view.type==='pick') for(const [i,round] of view.rounds.entries()) {await page.waitForTimeout(500);await dialog.locator('.mini-options button, .mini-code button').filter({hasText:round.options[answer[i]]}).and(dialog.getByRole('button',{name:round.options[answer[i]],exact:true})).click();}
  if(view.type==='order') for(const i of answer) {await dialog.getByRole('button',{name:view.items[i],exact:true}).click();await page.waitForTimeout(350);}
  if(view.type==='cash') {let left=answer[0];await page.waitForTimeout(700);for(const note of view.notes) while(left>=note) {await dialog.getByRole('button',{name:`₺ ${note}`,exact:true}).click();left-=note;}await dialog.getByRole('button',{name:'Ver',exact:true}).click();}
  if(view.type==='grid') {
    if(view.mode==='copy') await page.waitForTimeout(2900);
    for(const cell of answer) {await dialog.locator('.mini-grid button').nth(cell).click();await page.waitForTimeout(300);}
  }
}
test('a player signs a contract, works a shift with a mini task and is paid at its end',async({page},info)=>{
  test.setTimeout(150000);
  const headers=await enter(page,{zone:'jobs',x:3.9,z:-3.6});
  await page.getByRole('button',{name:'Meslekler',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'Temizlik görevlisi ayrıntıları'}).first().click();
  await expect(dialog.getByRole('region',{name:'Seçili meslek'})).toContainText('Temizlik tulumu');
  const {hour}=await work(page), shift=shiftsOf(professions.cleaner).find(item=>hour>=item.from&&hour<item.to)!;
  await dialog.getByLabel('Vardiya seç').selectOption(shift.id);
  await dialog.getByRole('button',{name:'Sözleşmeyi imzala ve işe gir'}).click();
  const contract=dialog.getByRole('region',{name:'Mesleğim'});
  for(const label of ['İşveren','Çalışan','Meslek','Pozisyon','Maaş','Çalışma süresi','Vardiya','Prim','İşe giriş','İzin hakkı','Sözleşme durumu']) await expect(contract.getByText(label,{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('contract.png')});
  await move(page,headers,{zone:'district',...workplaces.street.spots.square.stand});
  const start=page.getByRole('button',{name:hour>shift.to-1.2?/^Vardiya:|Vardiyaya başla/:'Vardiyaya başla'});
  await expect(start).toBeVisible({timeout:20000});
  await page.screenshot({path:info.outputPath('before-shift.png')});
  if(hour>shift.to-1.2) {
    // The last hour of a shift cannot start one; the clock is shared, so the row stands in.
    await testDb().query(`INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) SELECT e.character_id,e.id,floor(game_days_now())::bigint,floor(game_years_now())::bigint,game_days_now(),game_days_now()+8.0/24,game_days_now()
      FROM profession_employments e JOIN profession_progress USING (character_id) WHERE e.ended_at IS NULL AND e.character_id=(SELECT id FROM characters ORDER BY created_at DESC LIMIT 1)`);
    await move(page,headers,{zone:'district',...workplaces.street.spots.square.stand});
  } else await start.click();
  await page.getByRole('button',{name:/^Görev al/}).click({timeout:20000});
  await expect(page.getByText(/· 1\/3/).first()).toBeVisible({timeout:15000});
  await page.screenshot({path:info.outputPath('duty.png')});
  let {duty}=await work(page);
  const p=professions.cleaner, steps=p.duties[duty.task].steps;
  for(const [i,step] of steps.entries()) {
    await move(page,headers,{zone:'district',...spotOf(p.workplace,step.spot).spot.stand});
    await page.getByRole('button',{name:step.label}).click({timeout:20000});
    await expect(page.getByRole('progressbar',{name:step.label})).toBeVisible();
    await page.waitForTimeout(1200);
    await page.screenshot({path:info.outputPath(`step${i}.png`)});
    if(miniOf(p,duty.task,i,kindOf(p))) {
      await expect(dialog.locator('.mini strong')).toBeVisible({timeout:15000});
      await page.screenshot({path:info.outputPath('mini.png')});
      await play(page,duty.id);
      await expect(dialog).toBeHidden({timeout:10000});
    }
    await expect.poll(async()=>{duty=(await work(page)).duty;return duty?duty.step:steps.length;},{timeout:15000}).toBe(i+1);
  }
  await move(page,headers,{zone:'district',...workplaces.street.spots.square.stand});
  await expect(page.getByText(/^Vardiya · /).first()).toBeVisible();
  await page.getByRole('button',{name:'Vardiyayı bitir'}).click({timeout:20000});
  await expect(page.getByText(/Maaş ödendi/)).toBeVisible({timeout:15000});
  const after=await work(page);
  expect(after.shift).toBeNull();expect(after.today).toBe(1);expect(after.receipt.payMinor).toBeGreaterThan(0);
});
test('every kind of mini task can be played',async({page},info)=>{
  test.setTimeout(400000);
  const headers=await enter(page,{zone:'jobs',x:3.9,z:-3.6});
  const write={'X-Life-Request':'1'}, db=testDb(), p=professions.cleaner;
  expect((await page.request.post('/api/work/action',{headers:write,data:{kind:'apply',profession:'cleaner'}})).status()).toBe(200);
  const me=(await db.query('SELECT c.id FROM characters c JOIN profession_employments e ON e.character_id=c.id ORDER BY e.hired_at DESC LIMIT 1')).rows[0].id;
  const step=p.duties[0].steps.findIndex((_,i)=>miniOf(p,0,i,kindOf(p))), spot=spotOf(p.workplace,p.duties[0].steps[step].spot).spot;
  for(const kind of Object.keys(miniNames) as Mini[]) {
    await db.query('DELETE FROM profession_duties WHERE character_id=$1',[me]);await db.query('DELETE FROM work_shifts WHERE character_id=$1',[me]);
    const shift=(await db.query(`INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day) SELECT $1,id,floor(game_days_now())::bigint,0,game_days_now(),game_days_now()+.3,game_days_now() FROM profession_employments WHERE character_id=$1 RETURNING id`,[me])).rows[0].id;
    await db.query(`INSERT INTO profession_duties(character_id,profession,task,step,day,ready_at,shift_id,mini,mini_at) VALUES ($1,'cleaner',0,$2,0,now(),$3,$4,now())`,[me,step,shift,JSON.stringify(makeMini(kind))]);
    await move(page,headers,{zone:'district',...spot.stand});
    await page.getByRole('button',{name:p.duties[0].steps[step].label}).click({timeout:20000});
    const dialog=page.getByRole('dialog');
    await expect(dialog.locator('.mini strong')).toBeVisible({timeout:15000});
    await page.screenshot({path:info.outputPath('mini-'+kind+'.png')});
    await play(page,(await work(page)).duty.id);
    await expect(dialog,kind).toBeHidden({timeout:10000});
    expect((await work(page)).duty.step,kind).toBe(step+1);
  }
});
test('the manager panel changes nothing for others and shows the real time of a shift',async({page},info)=>{
  await enter(page,{zone:'district',x:-4,z:1});
  await menu(page,'Hesabım');
  await expect(page.getByText('Çıkış yap')).toBeVisible();
  await expect(page.getByRole('region',{name:'Yönetim paneli'})).toHaveCount(0);
  await testDb().query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters ORDER BY created_at DESC LIMIT 1)');
  await page.reload();
  await menu(page,'Hesabım');
  await page.getByRole('link',{name:'Yönetim paneli'}).click();
  await page.getByRole('button',{name:'Seçim ve kamu kurumları'}).click();
  const panel=page.getByRole('region',{name:'Yönetim paneli'});
  await expect(panel).toContainText('8 oyun saati = 40 gerçek dakika');
  await panel.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('admin.png')});
  await panel.getByLabel(/Bir oyun günü/).fill('240');
  await expect(panel).toContainText('80 gerçek dakika');
  await panel.getByLabel(/Bir oyun günü/).fill('120');
  await panel.getByRole('button',{name:'Kaydet'}).click();
  await expect(panel).toContainText('Kaydedildi');
  // §15: the economy as the ledger tells it.
  await page.getByRole('button',{name:'Ekonomi',exact:true}).click();
  const economy=page.getByRole('region',{name:'Ekonomi paneli'});
  await expect(economy).toContainText('Toplam para arzı');
  for(const label of ['Günlük üretilen para','Günlük harcanan para','Ortalama ücret','Ortalama mülk fiyatı','Fiyat endeksi','Şirket gelirleri (gün)','Vergi geliri (toplam)'])
    await expect(economy.getByText(label,{exact:true})).toBeVisible();
  await expect(economy.getByRole('list',{name:'Servet dağılımı'}).getByRole('listitem')).toHaveCount(5);
  await economy.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('economy.png')});
  // §40: a number changed on the panel, a list with its actions, and the record of both.
  await page.getByRole('button',{name:'Meslek ve maaş'}).click();
  const pay=page.getByRole('spinbutton',{name:'Kurye teslimat ücreti'});
  await pay.fill('2500');
  await pay.locator('..').getByRole('button',{name:'Kaydet'}).click();
  await expect(page.getByRole('status').filter({hasText:'Kaydedildi.'})).toBeVisible();
  await pay.locator('..').getByRole('button',{name:'Varsayılana dön'}).click();
  await expect(pay).toHaveValue('2400');
  await page.screenshot({path:info.outputPath('panel-ayarlar.png')});
  await page.getByRole('button',{name:'Oyuncular'}).click();
  await page.getByRole('button',{name:'Seç',exact:true}).first().click();
  await expect(page.getByRole('region',{name:'Seçili kayıt'}).getByRole('button',{name:'Askıya al'})).toBeVisible();
  await page.screenshot({path:info.outputPath('panel-oyuncular.png')});
  await page.getByRole('button',{name:'Denetim kaydı'}).click();
  await expect(page.getByRole('cell',{name:'setting'}).first()).toBeVisible();
});
test('every outdoor work place is off the road',async({page},info)=>{
  test.setTimeout(120000);
  const headers=await enter(page,{zone:'district',x:-4,z:1});
  for(const [key,spot] of Object.entries(workplaces.street.spots)) {
    await page.goto('about:blank');
    await place(headers,{zone:'district',...spot.stand});
    await page.goto('/');
    await expect(page.getByText('SEN',{exact:true})).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({path:info.outputPath('street-'+key+'.png')});
  }
});
test('every work room can be entered and drawn',async({page},info)=>{
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  const headers=await enter(page,{zone:'w_cafe',...portals.w_cafe.spawn});
  for(const zone of Object.keys(workRooms) as (keyof typeof workRooms)[]) {
    await page.goto('about:blank');
    await place(headers,{zone,x:0,z:workRooms[zone].edge.z-1.4});
    await page.goto('/');
    await expect(page.locator('main')).toHaveAttribute('data-zone',zone);
    await expect(page.locator('.location').getByText(workRooms[zone].name).filter({visible:true}).first()).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({path:info.outputPath(zone+'.png')});
  }
  expect(errors).toEqual([]);
});

test('the career tree is drawn, a promotion is asked for at the work place and answered',async({page},info)=>{
  test.setTimeout(120000);
  const headers=await enter(page,{zone:'jobs',x:3.9,z:-3.6}), dialog=page.getByRole('dialog'), p=professions.cleaner;
  await page.getByRole('button',{name:'Meslekler',exact:true}).click();
  await dialog.getByRole('button',{name:'Berber ayrıntıları'}).first().click();
  const tree=dialog.getByRole('region',{name:'Berber kariyer ağacı'});
  for(const title of ['Çırak','Kalfa','Berber','Usta Berber','Salon Yöneticisi','Salon Sahibi','Zincir İşletme Sahibi']) await expect(tree.getByRole('button',{name:new RegExp(title)}).first()).toBeVisible();
  await tree.getByRole('button',{name:/Zincir İşletme Sahibi/}).click();
  await expect(tree).toContainText('en az 4 çalışanı olan limited şirket');
  await tree.scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('tree-barber.png')});
  await page.request.post('/api/work/action',{headers:{'X-Life-Request':'1'},data:{kind:'apply',profession:'cleaner'}});
  const {rows:[me]}=await testDb().query('SELECT character_id AS id,id AS job FROM profession_employments ORDER BY hired_at DESC LIMIT 1');
  await teach(headers,Object.fromEntries(Object.keys(p.weights).map(id=>[id,5000])));
  await testDb().query("UPDATE profession_progress SET rank=0 WHERE profession='cleaner' AND rank>2");
  await testDb().query('UPDATE profession_progress SET xp=400,tasks=40,rank=2 WHERE character_id=$1',[me.id]);
  await testDb().query("INSERT INTO work_shifts(character_id,employment_id,day,year,start_day,end_day,mark_day,worked_hours,duties,ended_at,end_reason) SELECT $1,$2,n,1,1,1,1,8,6,clock_timestamp(),'done' FROM generate_series(1,3) n",[me.id,me.job]);
  await move(page,headers,{zone:'district',...workplaces.street.spots.square.stand});
  // A spot with many choices shows one button that opens the list ("title · count").
  await page.getByRole('button',{name:new RegExp(p.career[2].name+' · \\d+')}).click({timeout:20000});
  const ask=page.getByRole('button',{name:'Terfi iste · '+p.career[3].name});
  await expect(ask).toBeVisible({timeout:20000});
  await page.screenshot({path:info.outputPath('ask.png')});
  await ask.click();
  await expect(page.getByRole('progressbar',{name:'Terfi görüşmesi'})).toBeVisible();
  await page.getByRole('button',{name:'Terfi isteği inceleniyor'}).click({timeout:15000});
  await expect(dialog.getByRole('region',{name:'Terfi durumu'})).toContainText('isteğini değerlendiriyor');
  await page.screenshot({path:info.outputPath('tree-pending.png')});
  await dialog.getByRole('region',{name:'Terfi durumu'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('promotion.png')});
  await testDb().query('UPDATE profession_promotions SET answer_day=game_days_now() WHERE character_id=$1',[me.id]);
  await dialog.getByRole('button',{name:'Kapat'}).click();
  await page.getByRole('button',{name:'Terfi isteği inceleniyor'}).click();
  await expect(dialog.locator('[data-state=now]')).toContainText(p.career[3].name,{timeout:10000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
