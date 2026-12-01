import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

type Hooks = {__controls:{correction?:{zone:string;x:number;z:number;replay?:{dx:number;dz:number}[]}}};

test('the character is snapped to the server position and keeps walking toward its goal',async({page})=>{
  const write={'X-Life-Request':'1'};
  expect((await page.request.post('/api/register',{headers:write,data:{email:`${randomUUID()}@example.test`,password:'Reconcile-browser-test-5'}})).status()).toBe(201);
  expect((await page.request.post('/api/character',{headers:write,data:{name:'Ece Yıldız',outfit:'sage'}})).status()).toBe(201);
  await page.goto('/');
  await expect(page.getByLabel('250 oyun parası')).toBeVisible();
  const main=page.locator('main');
  await expect(main).toHaveAttribute('data-others','0');
  await expect.poll(()=>page.evaluate(()=>Boolean((window as unknown as Partial<Hooks>).__controls))).toBe(true);

  // A correction from the server moves the character there and replays the steps it had not answered yet.
  await page.evaluate(()=>{(window as unknown as Hooks).__controls.correction={zone:'district',x:-6,z:3,replay:[{dx:.5,dz:0},{dx:.5,dz:0}]};});
  await expect(main).toHaveAttribute('data-x','-5.000');
  await expect(main).toHaveAttribute('data-z','3.000');
});
