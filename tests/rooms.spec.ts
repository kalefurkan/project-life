import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

async function signIn(page:Page,name:string) {
  const write={'X-Life-Request':'1'};
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Rooms-browser-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name,outfit:'sage'}})).status()).toBe(201);
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
}

test('two players see each other in the street and lose sight of each other behind a door',async({page,browser},info)=>{
  const second=await browser.newContext({baseURL:'http://127.0.0.1:4173',viewport:{width:1440,height:960}});
  try {
    const other=await second.newPage();
    await signIn(page,'Ada Yılmaz');
    await signIn(other,'Efe Demir');
    const mine=page.locator('main'), theirs=other.locator('main');
    await expect(mine).toHaveAttribute('data-others','1',{timeout:20000});
    await expect(theirs).toHaveAttribute('data-others','1',{timeout:20000});
    await expect(page.getByText('Efe Demir',{exact:true})).toBeVisible();
    await page.screenshot({path:info.outputPath('two-players.png')});
    await page.getByRole('button',{name:'Sohbet',exact:true}).click();
    await other.getByRole('button',{name:'Sohbet',exact:true}).click();
    const chat=page.getByRole('dialog'), remoteChat=other.getByRole('dialog');
    await chat.getByLabel('Kanal').selectOption('nearby');
    await remoteChat.getByLabel('Kanal').selectOption('nearby');
    await chat.getByRole('button',{name:'Gönder'}).click();
    await expect(remoteChat.getByRole('log')).toContainText('Ada Yılmaz Merhaba!');
    await chat.getByRole('button',{name:'Kapat'}).click();
    await remoteChat.getByRole('button',{name:'Kapat'}).click();

    // Walking into the market takes Ada out of Efe's view.
    const canvas=page.locator('canvas');
    await expect(canvas).toHaveAttribute('data-market-door',/,/);
    const [x,y]=(await canvas.getAttribute('data-market-door'))!.split(',').map(Number);
    if(info.project.name==='mobile') await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await page.getByRole('button',{name:/Markete gir/}).click({timeout:20000});
    await expect(mine).toHaveAttribute('data-zone','market');
    await expect(theirs).toHaveAttribute('data-others','0',{timeout:10000});
    await expect(mine).toHaveAttribute('data-others','0');

    await page.getByRole('button',{name:/Dışarı çık/}).click();
    await expect(theirs).toHaveAttribute('data-others','1',{timeout:10000});
    await expect(mine).toHaveAttribute('data-others','1',{timeout:10000});

    // Closing the second window removes Efe from Ada's street.
    await other.close();
    await expect(mine).toHaveAttribute('data-others','0',{timeout:10000});
  } finally {
    await second.close();
  }
});

test('a second window takes the character over and the first one stays out',async({page,context})=>{
  await signIn(page,'Ada Yılmaz');
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {__controls?:{waiting?:boolean}}).__controls?.waiting)).toBe(false);
  const second=await context.newPage();
  await second.goto('/');
  const notice=page.getByRole('alertdialog');
  await expect(notice).toBeVisible({timeout:15000});
  await page.waitForTimeout(4000);                        // longer than the reconnect delay
  await expect(second.getByRole('alertdialog')).toHaveCount(0);
  // The choice is the player's: taking it back stops the other window.
  await notice.getByRole('button',{name:'Burada oyna'}).click();
  await expect(second.getByRole('alertdialog')).toBeVisible({timeout:15000});
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});
