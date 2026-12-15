import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {place,spots} from './support';

/**
 * V2 F1-08: a new character plays its first market shifts against the real server, as fast as the game's own timers allow.
 * It measures what a shift really pays and costs and where the first obstacle is. It does NOT replay thirty real minutes:
 * walking and clicking time is a parameter in the report. Runs only with LIFE_FIRST_SESSION=<shifts>.
 */
const shifts=Number(process.env.LIFE_FIRST_SESSION??0);
const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl&&shifts?test:test.skip;
const write={'x-life-request':'1'};
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const shelves:Record<string,string>={water:'drinks',apple:'produce',sandwich:'ready-meals'};

run('a new character earns from market shifts and meets its first obstacle',async()=>{
  const server=createServer(false,databaseUrl);
  const log:string[]=[];
  try {
    const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'First-session-passphrase-4'}});
    const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
    expect((await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ilk Oturum',outfit:'sage'}})).statusCode).toBe(201);
    await place(headers,spots.market);
    const command=async(body:Record<string,unknown>)=>{const r=await server.inject({method:'POST',url:'/api/life/action',headers,payload:{requestId:randomUUID(),...body}});return {status:r.statusCode,body:r.json()};};
    const state=async()=>(await server.inject({method:'GET',url:'/api/life',headers})).json();
    const first=await state();
    log.push(`Başlangıç: bakiye ₺${first.balanceMinor/100}, tokluk ${first.fullness}, su ${first.hydration}, enerji ${first.energy}`);
    let earned=0, done=0, recoveries=0, obstacle='';
    const began=Date.now();
    for(let i=0;i<shifts;i++) {
      const before=await state();
      const start=await command({kind:'start_work'});
      if(start.status!==200) {
        const why=`vardiya ${i+1} başlamadı: ${JSON.stringify(start.body)} (tokluk ${before.fullness}, su ${before.hydration}, enerji ${before.energy}, stres ${before.stress}, sağlık ${before.health})`;
        if(!obstacle) obstacle=why;
        log.push('Engel: '+why);
        if(recoveries>=3) break;
        // A player would now eat and drink. Buy what is needed and try again.
        recoveries++;
        let spent=0;
        for(const sku of ['water','water','sandwich','sandwich']) {const b=await command({kind:'buy',sku});if(b.status===200) spent+=sku==='water'?800:2200;await command({kind:'consume',sku});}
        earned-=spent;
        const fed=await state();
        log.push(`Yemek/içecek aldı (₺${spent/100}): tokluk ${fed.fullness}, su ${fed.hydration}, enerji ${fed.energy}, stres ${fed.stress}`);
        i--;continue;
      }
      const shift=start.body.marketShift;
      for(const sku of shift.stock) await command({kind:'place_stock',shiftId:shift.id,sku,shelf:shelves[sku]});
      await wait(Math.max(0,Date.parse(shift.readyAt)-Date.now())+150);
      const finish=await command({kind:'finish_work',shiftId:shift.id});
      if(finish.status!==200) {obstacle=`vardiya ${i+1} bitmedi: ${JSON.stringify(finish.body)}`;break;}
      const after=await state();
      earned+=after.balanceMinor-before.balanceMinor;done++;
      if(i<3||i===shifts-1) log.push(`Vardiya ${i+1}: ${(after.balanceMinor-before.balanceMinor)/100} ₺ · tokluk ${before.fullness}→${after.fullness}, su ${before.hydration}→${after.hydration}, enerji ${before.energy}→${after.energy} · XP ${after.marketXp}`);
    }
    const seconds=(Date.now()-began)/1000;
    const last=await state();
    log.push(`Biten vardiya: ${done}/${shifts}, toplam kazanç ₺${earned/100}, süre ${seconds.toFixed(0)} sn (vardiya başına ${(seconds/Math.max(1,done)).toFixed(1)} sn, yalnızca oyunun bekleme süresi + istek)`);
    log.push(`Sonda: bakiye ₺${last.balanceMinor/100}, tokluk ${last.fullness}, su ${last.hydration}, enerji ${last.energy}, sağlık ${last.health??'?'}, stres ${last.stress??'?'}`);
    log.push(obstacle?`İlk engel: ${obstacle}`:'Engel çıkmadı.');
    expect(done).toBeGreaterThan(0);
  } finally {
    await server.close();
    mkdirSync('.local',{recursive:true});writeFileSync('.local/first-session.txt',log.join('\n')+'\n');
  }
},590000);
