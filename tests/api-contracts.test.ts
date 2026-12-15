import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {apiVersion,clientApiHeader,contracts} from '../packages/shared/src/contracts';
import {movementRules} from '../packages/game-config/src/index';
import {parseInput,parsePortal,parseVehicle} from '../apps/game-server/src/rooms';
import {createServer} from '../apps/game-server/src/server';

// ajv is fastify's own validator; take the very copy the server uses.
const fastifyPath=createRequire(import.meta.url).resolve('fastify',{paths:[new URL('../apps/game-server/',import.meta.url).pathname]});
const Ajv=createRequire(fastifyPath)('ajv') as new(options:object)=>{compile:(schema:object)=>(value:unknown)=>boolean};
const ajv=new Ajv({allErrors:true,strict:false});
const check=(name:keyof typeof contracts,value:unknown)=>ajv.compile(contracts[name] as object)(value);

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const headers={'x-life-request':'1'};

test('the shared input contract and the server parser agree on samples',()=>{
  expect(contracts.inputMessage.properties.ticks.maxItems).toBe(movementRules.maxTicksPerMessage);
  const good={seq:1,zone:'district',sprint:false,riding:false,ticks:[[0,1]]};
  const bad:unknown[]=[
    {...good,seq:0},{...good,seq:1.5},{...good,sprint:'no'},{...good,ticks:[[0,1,2]]},{...good,ticks:[[2,0]]},
    {...good,ticks:Array.from({length:13},()=>[0,0])},{zone:'district'},{...good,drive:null},
  ];
  expect(check('inputMessage',good)).toBe(true);
  expect(parseInput(good)).toBeDefined();
  expect(check('inputMessage',{...good,extra:1})).toBe(true);   // tolerant reader
  expect(parseInput({...good,extra:1})).toBeDefined();
  expect(check('inputMessage',{...good,drive:true})).toBe(true);
  expect(parseInput({...good,drive:true})?.drive).toBe(true);
  for(const sample of bad) {
    expect(check('inputMessage',sample),JSON.stringify(sample)).toBe(false);
    expect(parseInput(sample),JSON.stringify(sample)).toBeUndefined();
  }
});

test('the shared vehicle contract and the server parser agree on samples',()=>{
  const good=[{seq:1,action:'take'},{seq:2,action:'enter',vehicleId:randomUUID()},{seq:3,action:'leave'}];
  const bad:unknown[]=[{seq:1,action:'steal'},{seq:0,action:'take'},{seq:1,action:'enter',vehicleId:'nope'},{action:'take'}];
  for(const sample of good) {expect(check('vehicleMessage',sample)).toBe(true);expect(parseVehicle(sample)).toBeDefined();}
  for(const sample of bad) {expect(check('vehicleMessage',sample),JSON.stringify(sample)).toBe(false);expect(parseVehicle(sample),JSON.stringify(sample)).toBeUndefined();}
});

test('the shared portal contract and the server parser agree on samples',()=>{
  const good=[{seq:1,zone:'district',way:{kind:'taxi',to:'ihlamur'}},{seq:2,zone:'district',way:{kind:'metro',to:'ihlamur'}},{seq:3,zone:'district',way:{kind:'gate',to:'ihlamur'}}];
  const bad:unknown[]=[{seq:1,zone:'district',way:{kind:'warp',to:'ihlamur'}},{seq:0,zone:'district',way:{kind:'taxi',to:'ihlamur'}},{seq:1,zone:'district'},{seq:1,zone:'district',way:{kind:'taxi'}}];
  for(const sample of good) {expect(check('portalMessage',sample),JSON.stringify(sample)).toBe(true);expect(parsePortal(sample),JSON.stringify(sample)).toBeDefined();}
  for(const sample of bad) {
    // The schema rejects bad shapes; the parser also rejects them (a taxi without `to` is a shape error only the parser sees).
    expect(parsePortal(sample),JSON.stringify(sample)).toBeUndefined();
  }
  for(const sample of bad.slice(0,3)) expect(check('portalMessage',sample),JSON.stringify(sample)).toBe(false);
});

test('HTTP body contracts accept and reject the right shapes',()=>{
  expect(check('registerBody',{email:'a@b.co',password:'12345678'})).toBe(true);
  expect(check('registerBody',{email:'a@b.co',password:'short'})).toBe(false);
  expect(check('registerBody',{email:'nope',password:'12345678'})).toBe(false);
  expect(check('loginBody',{email:'a@b.co',password:'x'})).toBe(true);
  expect(check('characterBody',{name:'Ada Lovelace',outfit:'sage'})).toBe(true);
  expect(check('characterBody',{name:'Ada Lovelace',outfit:'sage',age:40})).toBe(false);
  expect(check('ticketResponse',{ticket:'abc'})).toBe(true);
  expect(check('ticketResponse',{})).toBe(false);
  expect(check('ackMessage',{seq:1,zone:'district',x:1,z:2,dropped:0,origin:'x'})).toBe(true);
});

test('the Unity message classes are generated from the shared contracts',()=>{
  const out=execFileSync('node',['--experimental-strip-types','tools/contracts/generate-unity-messages.mjs','--check'],{encoding:'utf8'});
  expect(out).toContain('up to date');
});

const run=databaseUrl?test:test.skip;
run('the server announces its API version and refuses a client that is too old',async()=>{
  const server=createServer(false,databaseUrl,true);
  try {
    const info=await server.inject({method:'GET',url:'/api/version'});
    expect(info.statusCode).toBe(200);
    expect(info.json()).toEqual({api:apiVersion.current,minimumClient:apiVersion.minimumClient});
    expect(info.headers['x-life-api']).toBe(String(apiVersion.current));
    const ok=await server.inject({method:'GET',url:'/api/version',headers:{[clientApiHeader]:String(apiVersion.current)}});
    expect(ok.statusCode).toBe(200);
    const old=await server.inject({method:'GET',url:'/api/version',headers:{[clientApiHeader]:'0'}});
    expect(old.statusCode).toBe(426);
    expect(old.json()).toEqual({code:'CLIENT_TOO_OLD',minimum:apiVersion.minimumClient});
    // A client that does not say anything (today's web client) keeps working.
    expect((await server.inject({method:'GET',url:'/api/session',headers})).statusCode).toBe(401);
  } finally {await server.close();}
});
