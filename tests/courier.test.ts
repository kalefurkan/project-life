import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {certify,grow,place,spots} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

run('a courier delivery is owned, timed, assigned and paid exactly once',async()=>{
  const server=createServer(false,databaseUrl);
  const write={'x-life-request':'1'};
  async function character() {
    const registered=await server.inject({method:'POST',url:'/api/register',headers:write,
      payload:{email:`${randomUUID()}@example.test`,password:'Local-courier-test-5'}});
    expect(registered.statusCode).toBe(201);
    const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
    expect((await server.inject({method:'POST',url:'/api/character',headers,
      payload:{name:'Ece Yıldız',outfit:'sage'}})).statusCode).toBe(201);
    await place(headers,spots.market);
    return headers;
  }

  try {
    const headers=await character();
    const other=await character();
    const command=(body:Record<string,unknown>,requestId:string=randomUUID(),owner=headers)=>
      server.inject({method:'POST',url:'/api/life/action',headers:owner,payload:{...body,requestId}});
    const load=()=>server.inject({method:'GET',url:'/api/life',headers});
    expect((await command({kind:'accept_delivery',destinationId:'office'})).statusCode).toBe(400);
    expect((await command({kind:'accept_delivery'})).json()).toEqual({code:'TOO_YOUNG'});
    await grow(headers,2);
    await grow(other,2);
    expect((await command({kind:'accept_delivery'})).json()).toEqual({code:'LICENCE_REQUIRED'});
    await certify(headers,'driving_b');
    await certify(other,'driving_b');
    const acceptId=randomUUID();
    const accepted=await command({kind:'accept_delivery'},acceptId);
    expect(accepted.statusCode).toBe(200);
    const delivery=accepted.json().courierDelivery;
    expect(delivery).toMatchObject({destinationId:'park'});
    expect((await load()).json().courierDelivery).toEqual(delivery);
    expect((await command({kind:'accept_delivery'},acceptId)).json().courierDelivery).toEqual(delivery);
    expect((await command({kind:'accept_delivery'})).json()).toEqual({code:'DELIVERY_ACTIVE'});
    expect((await command({kind:'start_work'})).json()).toEqual({code:'DELIVERY_ACTIVE'});

    const finish={kind:'finish_delivery',deliveryId:delivery.id,destinationId:'park'};
    expect((await command({...finish,destinationId:'office'})).json()).toEqual({code:'DELIVERY_ADDRESS'});
    expect((await command(finish,randomUUID(),other)).json()).toEqual({code:'DELIVERY_MISSING'});
    expect((await command({...finish,payMinor:990000})).statusCode).toBe(400);
    expect((await command(finish)).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.street);
    expect((await command(finish)).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.park);
    expect((await command(finish)).json()).toEqual({code:'DELIVERY_EARLY'});
    await wait(Math.max(0,Date.parse(delivery.readyAt)-Date.now())+100);
    const finishIds=[randomUUID(),randomUUID()];
    const results=await Promise.all(finishIds.map(id=>command(finish,id)));
    expect(results.map(result=>result.statusCode).sort()).toEqual([200,409]);
    expect((await load()).json()).toMatchObject({
      balanceMinor:27400,courierXp:12,courierDelivery:null,fullness:68,hydration:61,energy:79,
      courierReceipt:{destinationId:'park',payMinor:2400,xp:12},
    });
    const winner=results.findIndex(result=>result.statusCode===200);
    expect((await command(finish,finishIds[winner])).json()).toMatchObject({balanceMinor:27400,courierXp:12});
    await place(headers,spots.market);
    expect((await command({kind:'accept_delivery'})).json().courierDelivery.destinationId).toBe('office');
    expect((await command(finish)).json()).toEqual({code:'DELIVERY_MISSING'});
    expect((await command({kind:'start_work'},randomUUID(),other)).statusCode).toBe(200);
    expect((await command({kind:'accept_delivery'},randomUUID(),other)).json()).toEqual({code:'WORK_ACTIVE'});
  } finally {
    await server.close();
  }
},18000);
