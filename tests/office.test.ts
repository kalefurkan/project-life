import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {officeDocuments} from '../packages/game-config/src/index';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';
import {place,spots} from './support';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const run=databaseUrl?test:test.skip;

run('office shifts verify document folders, persist progress and pay once',async()=>{
  const server=createServer(false,databaseUrl);
  const write={'x-life-request':'1'};
  try {
    const registration=await server.inject({method:'POST',url:'/api/register',headers:write,
      payload:{email:`${randomUUID()}@example.test`,password:'Office-test-passphrase-5'}});
    expect(registration.statusCode).toBe(201);
    const headers={...write,cookie:String(registration.headers['set-cookie']).split(';')[0]};
    expect((await server.inject({method:'POST',url:'/api/character',headers,payload:{name:'Ece Yıldız',outfit:'sage'}})).statusCode).toBe(201);
    const command=(body:Record<string,unknown>,requestId:string=randomUUID())=>server.inject({method:'POST',url:'/api/life/action',headers,payload:{...body,requestId}});
    await place(headers,spots.market);
    expect((await command({kind:'start_office',task:'sort_mail'})).json()).toEqual({code:'WRONG_PLACE'});
    await place(headers,spots.office);
    const startId=randomUUID();
    const start=await command({kind:'start_office',task:'sort_mail'},startId);
    expect(start.statusCode).toBe(200);
    const shift=start.json().officeShift;
    expect(shift.documents).toHaveLength(3);
    await place(headers,spots.market);
    expect((await command({kind:'start_work'})).json()).toEqual({code:'OFFICE_ACTIVE'});
    await place(headers,spots.office);
    const first=shift.documents[0];
    const correct=officeDocuments.find(item=>item.id===first)!;
    const wrongFolder=officeDocuments.find(item=>item.folder!==correct.folder)!.folder;
    expect((await command({kind:'process_document',shiftId:shift.id,document:first,folder:wrongFolder})).json()).toEqual({code:'OFFICE_FOLDER'});
    const processedId=randomUUID();
    const processed=await command({kind:'process_document',shiftId:shift.id,document:first,folder:correct.folder},processedId);
    expect(processed.statusCode).toBe(200);
    expect(processed.json().officeShift.completed).toBe(1);
    expect((await command({kind:'process_document',shiftId:shift.id,document:first,folder:correct.folder},processedId)).json().officeShift.completed).toBe(1);
    let current=processed.json().officeShift;
    for(const document of shift.documents.slice(1)) {
      const folder=officeDocuments.find(item=>item.id===document)!.folder;
      current=(await command({kind:'process_document',shiftId:shift.id,document,folder})).json().officeShift;
    }
    const early=await command({kind:'finish_office',shiftId:shift.id});
    expect(early.json()).toEqual({code:'OFFICE_EARLY'});
    await wait(Math.max(0,Date.parse(shift.readyAt??new Date(Date.now()+5_000).toISOString())-Date.now())+100);
    const paidId=randomUUID();
    const paid=await command({kind:'finish_office',shiftId:shift.id},paidId);
    expect(paid.statusCode).toBe(200);
    expect(paid.json()).toMatchObject({balanceMinor:27200,officeXp:12,officeShift:null,officeReceipt:{id:shift.id,task:'sort_mail',payMinor:2200,xp:12}});
    expect((await command({kind:'finish_office',shiftId:shift.id},paidId)).json()).toEqual(paid.json());
    const locked=await command({kind:'start_office',task:'file_records'});
    expect(locked.statusCode).toBe(200);
    expect(locked.json().officeShift.task).toBe('file_records');
  } finally {await server.close();}
},12000);
