import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {seesVehicle} from '../apps/game-server/src/rooms';
import {createServer} from '../apps/game-server/src/server';
import {testDb} from './support';
import {hoodIds,hops} from '../packages/world-system/src/index';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;
const write={'x-life-request':'1'};

test('vehicles reach those nearby, and the people they belong to anywhere',()=>{
  const viewer={id:'me',hood:'district' as const}, car={zone:'district',owner:'x',driver:'',riders:''};
  expect(seesVehicle(viewer,car)).toBe(true);
  const far={...car,zone:hoodIds.find(id=>hops('district',id)>1)!};
  expect(seesVehicle(viewer,far)).toBe(false);
  expect(seesVehicle(viewer,{...far,owner:'me'})).toBe(true);
  expect(seesVehicle(viewer,{...far,driver:'me'})).toBe(true);
  expect(seesVehicle(viewer,{...far,riders:'x,me'})).toBe(true);
});

run('a write sent again with the same request id is done once and answered the same',async()=>{
  const server=createServer(false,databaseUrl), db=testDb();
  try {
    const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Replay-test-passphrase-4'}});
    const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
    const id=(await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Tekrar Deneme',outfit:'sage'}})).json().character.id as string;
    await server.inject({method:'GET',url:'/api/life',headers});
    const requestId=randomUUID();
    const deposit=(amountMinor:number,key=requestId)=>server.inject({method:'POST',url:'/api/life/action',headers:{...headers,'x-request-id':key},
      payload:{kind:'deposit',amountMinor,requestId:randomUUID()}});
    const wallet=async()=>Number((await db.query('SELECT balance_minor AS b FROM life_state WHERE character_id=$1',[id])).rows[0].b);
    const before=await wallet();
    const first=await deposit(100);
    expect(first.statusCode).toBe(200);
    const again=await deposit(100);
    expect(again.statusCode).toBe(200);
    expect(again.headers['x-replayed']).toBe('1');
    expect(again.json()).toEqual(first.json());
    expect(await wallet()).toBe(before-100);
    expect((await deposit(200)).json()).toEqual({code:'REQUEST_ID_REUSED'});
    // A refusal is an answer too.
    const refusedKey=randomUUID();
    const refused=await deposit(9_000_000,refusedKey);
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect((await deposit(9_000_000,refusedKey)).json()).toEqual(refused.json());
    expect((await deposit(100,randomUUID())).statusCode).toBe(200);
    expect(await wallet()).toBe(before-200);
  } finally {await server.close();}
});
