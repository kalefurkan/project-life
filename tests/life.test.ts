import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {place,spots} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

run('market actions debit once, serialize concurrent purchases and persist needs',async()=>{
  const server=createServer(false,databaseUrl);
  const email=`${randomUUID()}@example.test`;
  const write={'x-life-request':'1'};
  try {
    const account=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email,password:'Local-life-test-5'}});
    expect(account.statusCode).toBe(201);
    const cookie=String(account.headers['set-cookie']).split(';')[0];
    const headers={...write,cookie};
    const load=()=>server.inject({method:'GET',url:'/api/life',headers});
    expect((await load()).statusCode).toBe(404);
    const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}});
    expect(created.statusCode).toBe(201);
    await place(headers,spots.market);

    const action=(kind:string,sku:string,requestId=randomUUID(),extra:Record<string,unknown>={})=>
      server.inject({method:'POST',url:'/api/life/action',headers,payload:{kind,sku,requestId,...extra}});
    expect((await load()).json()).toEqual({balanceMinor:25000,bankBalanceMinor:0,constructionXp:0,constructionJob:null,constructionReceipt:null,officeXp:0,officeShift:null,officeReceipt:null,barberXp:0,barberService:null,barberReceipt:null,courierXp:0,courierDelivery:null,courierReceipt:null,marketXp:0,marketShift:null,marketHistory:[],health:90,hygiene:80,happiness:70,social:60,ranks:{market:0,barber:0,office:0,courier:0,construction:0},taskLevels:{trade:1,computer:1},stress:15,motivation:70,activity:null,fullness:72,hydration:68,energy:84,revision:0,inventory:[]});
    await place(headers,spots.street);
    expect((await action('buy','sandwich')).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.market);
    expect((await action('buy','water',randomUUID(),{priceMinor:1})).statusCode).toBe(400);
    const firstId=randomUUID();
    const purchases=await Promise.all([action('buy','sandwich',firstId),action('buy','sandwich',firstId)]);
    for(const result of purchases) {
      expect(result.statusCode).toBe(200);
      expect(result.json()).toMatchObject({balanceMinor:22800,revision:1,inventory:[{sku:'sandwich',quantity:1}]});
    }
    expect((await action('buy','water',firstId)).json()).toEqual({code:'ACTION_CONFLICT'});

    const results=await Promise.all(Array.from({length:11},()=>action('buy','sandwich')));
    expect(results.filter(response=>response.statusCode===200)).toHaveLength(10);
    expect(results.find(response=>response.statusCode===409)?.json()).toEqual({code:'INSUFFICIENT_FUNDS'});
    const consumeId=randomUUID();
    for(let attempt=0;attempt<2;attempt++) {
      const result=await action('consume','sandwich',consumeId);
      expect(result.statusCode).toBe(200);
      expect(result.json()).toMatchObject({balanceMinor:800,fullness:100,hydration:68,energy:90,
        revision:12,inventory:[{sku:'sandwich',quantity:10}]});
    }
    expect((await action('consume','apple')).json()).toEqual({code:'ITEM_MISSING'});
    expect((await action('buy','water')).json().balanceMinor).toBe(0);
    expect((await action('consume','water')).json()).toMatchObject({hydration:92});
    expect((await load()).json()).toMatchObject({balanceMinor:0,fullness:100,hydration:92,energy:90,
      revision:14,inventory:[{sku:'sandwich',quantity:10}]});
    const command=(body:Record<string,unknown>,requestId:string=randomUUID())=>
      server.inject({method:'POST',url:'/api/life/action',headers,payload:{...body,requestId}});
    expect((await command({kind:'start_work',task:'price_check'})).json()).toEqual({code:'WORK_RANK_REQUIRED'});
    const start=await command({kind:'start_work'});
    expect(start.statusCode).toBe(200);
    const shift=start.json().marketShift;
    const shiftId=shift.id;
    expect(shift.stock).toHaveLength(3);
    expect((await command({kind:'start_work'})).json()).toEqual({code:'WORK_ACTIVE'});
    expect((await command({kind:'finish_work',shiftId})).json()).toEqual({code:'STOCK_INCOMPLETE'});

    const shelves:Record<string,string>={water:'drinks',apple:'produce',sandwich:'ready-meals'};
    const wrongShelf=Object.values(shelves).find(shelf=>shelf!==shelves[shift.stock[0]]);
    const firstStock={kind:'place_stock',shiftId,sku:shift.stock[0],shelf:shelves[shift.stock[0]]};
    expect((await command({...firstStock,shelf:wrongShelf})).json()).toEqual({code:'WRONG_SHELF'});
    expect((await load()).json().marketShift.placed).toBe(0);
    const placementId=randomUUID();
    for(let attempt=0;attempt<2;attempt++) {
      expect((await command(firstStock,placementId)).json().marketShift.placed).toBe(1);
    }
    expect((await command(firstStock)).json()).toEqual({code:'STOCK_CHANGED'});
    for(const sku of shift.stock.slice(1)) {
      expect((await command({kind:'place_stock',shiftId,sku,shelf:shelves[sku]})).statusCode).toBe(200);
    }
    expect((await command({kind:'finish_work',shiftId})).json()).toEqual({code:'WORK_EARLY'});
    await wait(Math.max(0,Date.parse(shift.readyAt)-Date.now())+100);
    const finishes=await Promise.all([command({kind:'finish_work',shiftId}),command({kind:'finish_work',shiftId})]);
    expect(finishes.map(response=>response.statusCode).sort()).toEqual([200,409]);
    expect(finishes.find(response=>response.statusCode===200)?.json()).toMatchObject({
      balanceMinor:1500,marketShift:null,marketXp:10,fullness:94,hydration:84,energy:87,
      marketHistory:[{id:shiftId,xp:10,payMinor:1500}],
    });
    const second=(await command({kind:'start_work'})).json().marketShift;
    expect(second).toBeTruthy();
    expect((await command({kind:'finish_work',shiftId})).json()).toEqual({code:'WORK_MISSING'});
    expect((await load()).json().marketShift.id).not.toEqual(shiftId);

    expect((await command({kind:'deposit',amountMinor:1.5})).statusCode).toBe(400);
    const depositId=randomUUID();
    for(let attempt=0;attempt<2;attempt++) {
      expect((await command({kind:'deposit',amountMinor:1100},depositId)).json())
        .toMatchObject({balanceMinor:400,bankBalanceMinor:1100});
    }
    expect((await command({kind:'deposit',amountMinor:1000},depositId)).json()).toEqual({code:'ACTION_CONFLICT'});
    const withdrawals=await Promise.all([command({kind:'withdraw',amountMinor:800}),command({kind:'withdraw',amountMinor:800})]);
    expect(withdrawals.map(response=>response.statusCode).sort()).toEqual([200,409]);
    expect((await load()).json()).toMatchObject({balanceMinor:1200,bankBalanceMinor:300,marketXp:10});
    for(const sku of second.stock) {
      expect((await command({kind:'place_stock',shiftId:second.id,sku,shelf:shelves[sku]})).statusCode).toBe(200);
    }
    await wait(Math.max(0,Date.parse(second.readyAt)-Date.now())+100);
    expect((await command({kind:'finish_work',shiftId:second.id})).json().marketXp).toBe(20);
    const priceStartId=randomUUID();
    const priceShift=(await command({kind:'start_work',task:'price_check'},priceStartId)).json().marketShift;
    expect(priceShift.task).toBe('price_check');
    expect((await command({kind:'start_work'},priceStartId)).json()).toEqual({code:'ACTION_CONFLICT'});
    expect((await command({kind:'place_stock',shiftId:priceShift.id,sku:priceShift.stock[0],shelf:shelves[priceShift.stock[0]]})).json())
      .toEqual({code:'WORK_TASK_MISMATCH'});
    let current=priceShift;
    const priceCheck=(priceMinor:number,requestId?:string)=>command({
      kind:'check_price',shiftId:current.id,sku:current.stock[current.placed],priceMinor,
    },requestId);
    for(let placed=0;placed<priceShift.stock.length;placed++) {
      const reference=priceShift.priceCatalog[placed].priceMinor;
      expect(current.priceChoices).toContain(reference);
      if(placed===0) {
        const incorrect=current.priceChoices.find((price:number)=>price!==reference);
        expect((await priceCheck(incorrect)).json()).toEqual({code:'WRONG_PRICE'});
        expect((await load()).json().marketShift.placed).toBe(0);
      }
      const idempotencyKey=randomUUID();
      const step=(await priceCheck(reference,idempotencyKey)).json();
      expect(step.marketShift.placed).toBe(placed+1);
      expect((await priceCheck(reference,idempotencyKey)).json().marketShift.placed).toBe(placed+1);
      current=step.marketShift;
    }
    await wait(Math.max(0,Date.parse(priceShift.readyAt)-Date.now())+100);
    expect((await command({kind:'finish_work',shiftId:priceShift.id})).json()).toMatchObject({
      balanceMinor:4760,marketShift:null,marketXp:35,fullness:83,hydration:70,energy:80,
      marketHistory:[{id:priceShift.id,task:'price_check',xp:15,payMinor:2060},
        {id:second.id,task:'shelf_stock',xp:10,payMinor:1500},{id:shiftId,task:'shelf_stock',xp:10,payMinor:1500}],
    });
    expect((await server.inject({method:'GET',url:'/api/life'})).statusCode).toBe(401);
  } finally {
    await server.close();
  }
},30000);
