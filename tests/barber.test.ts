import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {gameYearSeconds} from '../packages/game-config/src/index';
import {grow,place,spots} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

run('a barber request verifies the ordered style and tools before granting one reward',async()=>{
  const server=createServer(false,databaseUrl);
  const write={'x-life-request':'1'};
  async function character() {
    const response=await server.inject({method:'POST',url:'/api/register',headers:write,
      payload:{email:`${randomUUID()}@example.test`,password:'Barber-test-passphrase-5'}});
    expect(response.statusCode).toBe(201);
    const headers={...write,cookie:String(response.headers['set-cookie']).split(';')[0]};
    expect((await server.inject({method:'POST',url:'/api/character',headers,
      payload:{name:'Ece Yıldız',outfit:'indigo'}})).statusCode).toBe(201);
    await grow(headers,2,gameYearSeconds);
    await place(headers,spots.market);
    return headers;
  }

  try {
    const headers=await character();
    const other=await character();
    const command=(body:Record<string,unknown>,requestId:string=randomUUID(),owner=headers)=>
      server.inject({method:'POST',url:'/api/life/action',headers:owner,payload:{...body,requestId}});
    const load=()=>server.inject({method:'GET',url:'/api/life',headers});
    expect((await command({kind:'accept_haircut'})).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.barber);
    await place(other,spots.barber);
    const acceptId=randomUUID();
    const accepted=await command({kind:'accept_haircut'},acceptId);
    expect(accepted.statusCode).toBe(200);
    const service=accepted.json().barberService;
    expect(service).toMatchObject({styleId:'classic',styleSelected:false,steps:['comb','scissors','clipper'],completedSteps:0});
    expect((await command({kind:'accept_haircut'},acceptId)).json().barberService.id).toBe(service.id);
    expect((await command({kind:'accept_haircut'})).json()).toEqual({code:'BARBER_ACTIVE'});
    await place(headers,spots.market);
    expect((await command({kind:'start_work'})).json()).toEqual({code:'BARBER_ACTIVE'});
    expect((await command({kind:'accept_delivery'})).json()).toEqual({code:'BARBER_ACTIVE'});
    await place(headers,spots.barber);
    const choose={kind:'choose_haircut',serviceId:service.id,choice:'classic'};
    const finish={kind:'finish_haircut',serviceId:service.id};
    expect((await command(choose,randomUUID(),other)).json()).toEqual({code:'BARBER_MISSING'});
    expect((await command({...choose,choice:'fade'})).json()).toEqual({code:'BARBER_WRONG_STYLE'});
    expect((await command(finish)).json()).toEqual({code:'BARBER_STYLE_REQUIRED'});
    expect((await command(choose)).statusCode).toBe(200);
    expect((await command(finish)).json()).toEqual({code:'BARBER_STEPS_REQUIRED'});
    const cut={kind:'cut_hair',serviceId:service.id,choice:'comb'};
    expect((await command({...cut,choice:'scissors'})).json()).toEqual({code:'BARBER_WRONG_TOOL'});
    const stepId=randomUUID();
    expect((await command(cut,stepId)).json().barberService.completedSteps).toBe(1);
    expect((await command(cut,stepId)).json().barberService.completedSteps).toBe(1);
    expect((await load()).json().barberService.completedSteps).toBe(1);
    expect((await command({...cut,choice:'scissors'})).statusCode).toBe(200);
    expect((await command({...cut,choice:'clipper'})).statusCode).toBe(200);
    expect((await command(finish)).json()).toEqual({code:'BARBER_EARLY'});
    await wait(Math.max(0,Date.parse(service.readyAt)-Date.now())+100);
    const ids=[randomUUID(),randomUUID()];
    const completions=await Promise.all(ids.map(id=>command(finish,id)));
    expect(completions.map(result=>result.statusCode).sort()).toEqual([200,409]);
    const winner=completions.findIndex(result=>result.statusCode===200);
    expect((await command(finish,ids[winner])).json()).toMatchObject({
      balanceMinor:27800,barberXp:14,barberService:null,fullness:69,hydration:63,energy:78,
      barberReceipt:{id:service.id,styleId:'classic',payMinor:2800,xp:14},
    });
    expect((await command({kind:'accept_haircut'})).json().barberService.styleId).toBe('fade');
  } finally {
    await server.close();
  }
},18000);
