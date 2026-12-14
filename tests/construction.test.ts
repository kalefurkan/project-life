import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {certify,grow,place,spots} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

run('construction enforces the material sequence and credits the final placement once',async()=>{
  const server=createServer(false,databaseUrl);
  const write={'x-life-request':'1'};
  try {
    const registration=await server.inject({method:'POST',url:'/api/register',headers:write,
      payload:{email:`${randomUUID()}@example.test`,password:'Construction-test-passphrase-5'}});
    expect(registration.statusCode).toBe(201);
    const headers={...write,cookie:String(registration.headers['set-cookie']).split(';')[0]};
    expect((await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).statusCode).toBe(201);
    const command=(body:Record<string,unknown>,requestId:string=randomUUID())=>
      server.inject({method:'POST',url:'/api/life/action',headers,payload:{...body,requestId}});
    expect((await command({kind:'start_construction'})).json()).toEqual({code:'TOO_YOUNG'});
    await grow(headers,2);
    await certify(headers,'safety');
    await place(headers,spots.street);
    expect((await command({kind:'start_construction'})).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.depot);
    const start=await command({kind:'start_construction'});
    expect(start.statusCode).toBe(200);
    const job=start.json().constructionJob;
    expect(job.materials).toEqual(['timber','bricks','cement']);
    await place(headers,spots.barber);
    expect((await command({kind:'accept_haircut'})).json()).toEqual({code:'CONSTRUCTION_ACTIVE'});
    await place(headers,spots.staging);
    const options={jobId:job.id,material:'timber'};
    expect((await command({kind:'place_material',...options})).json()).toEqual({code:'CONSTRUCTION_PICK_FIRST'});
    expect((await command({kind:'pick_material',...options})).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.depot);
    expect((await command({kind:'pick_material',...options,material:'bricks'})).json()).toEqual({code:'CONSTRUCTION_MATERIAL'});
    await place(headers,spots.staging);
    for(const [index,material] of job.materials.entries()) {
      await place(headers,spots.depot);
      const pickId=randomUUID();
      const pick={kind:'pick_material',jobId:job.id,material};
      const picked=await command(pick,pickId);
      expect(picked.statusCode).toBe(200);
      const active=picked.json().constructionJob;
      expect((await command(pick,pickId)).json().constructionJob).toEqual(active);
      expect((await server.inject({method:'GET',url:'/api/life',headers})).json().constructionJob).toEqual(active);
      const drop={...pick,kind:'place_material'};
      expect((await command(drop)).json()).toEqual({code:'WRONG_PLACE'});
      await place(headers,spots.staging);
      expect((await command(drop)).json()).toEqual({code:'CONSTRUCTION_EARLY'});
      await wait(Math.max(0,Date.parse(active.carryReadyAt)-Date.now())+400);
      const placeId=randomUUID();
      const placed=await command(drop,placeId);
      expect(placed.statusCode).toBe(200);
      expect((await command(drop,placeId)).json()).toEqual(placed.json());
      if(index<job.materials.length-1) {
        expect(placed.json()).toMatchObject({balanceMinor:25000,constructionXp:0,constructionJob:{placed:index+1,carryReadyAt:null}});
      } else {
        expect(placed.json()).toMatchObject({balanceMinor:28600,constructionXp:18,constructionJob:null,
          constructionReceipt:{id:job.id,payMinor:3600,xp:18},fullness:67,hydration:60,energy:76});
        expect((await command(drop)).json()).toEqual({code:'CONSTRUCTION_MISSING'});
      }
    }
  } finally {
    await server.close();
  }
},18000);
