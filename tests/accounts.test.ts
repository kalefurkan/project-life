import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const headers={'x-life-request':'1'};
const run=databaseUrl ? test : test.skip;

run('a durable account owns one character and revokes its session on logout',async()=>{
  let server=createServer(false,databaseUrl,true);
  const email=`${randomUUID()}@example.test`;
  const password='Local-test-passphrase-5';
  try {
    const anonymous=await server.inject({method:'GET',url:'/api/session'});
    expect(anonymous.statusCode).toBe(401);
    const rejected=await server.inject({method:'POST',url:'/api/register',headers:{...headers,'sec-fetch-site':'cross-site'},payload:{email,password}});
    expect(rejected.statusCode).toBe(403);
    const registered=await server.inject({method:'POST',url:'/api/register',headers,payload:{email:email.toUpperCase(),password}});
    expect(registered.statusCode).toBe(201);
    expect(registered.json()).toEqual({email,character:null});
    const setCookie=String(registered.headers['set-cookie']);
    expect(setCookie).toMatch(/HttpOnly; SameSite=Strict; Max-Age=604800; Secure/);
    expect(registered.headers['cache-control']).toBe('no-store');
    const cookie=setCookie.split(';')[0];
    const options={method:'POST' as const,url:'/api/character',headers:{...headers,cookie},payload:{name:'Çağla Işık',outfit:'sage',customization:{hometown:'Ihlamur',skin:'Esmer'}}};
    const anonymousCreate=await server.inject({...options,headers});
    expect(anonymousCreate.statusCode).toBe(401);
    const extraField=await server.inject({...options,payload:{...options.payload,age:40}});
    expect(extraField.statusCode).toBe(400);
    expect((await server.inject({...options,payload:{...options.payload,customization:{skin:'Geçersiz'}}})).statusCode).toBe(400);
    const results=await Promise.all([server.inject(options),server.inject(options)]);
    expect(results.map(response=>response.statusCode).sort()).toEqual([201,409]);
    const saved=results.find(response=>response.statusCode===201)!.json().character;
    expect(saved).toMatchObject({name:'Çağla Işık',age:16,outfit:'sage'});
    expect(saved.customization).toMatchObject({hometown:'Ihlamur',skin:'Esmer'});
    const location=await server.inject({method:'GET',url:'/api/presence',headers:{cookie}});
    expect(location.json()).toMatchObject({zone:'ihlamur'});
    const logout=await server.inject({method:'POST',url:'/api/logout',headers:{...headers,cookie}});
    expect(logout.statusCode).toBe(204);
    expect(await server.inject({method:'GET',url:'/api/session',headers:{cookie}})).toHaveProperty('statusCode',401);
    await server.close();

    server=createServer(false,databaseUrl,true);
    const wrong=await server.inject({method:'POST',url:'/api/login',headers,payload:{email,password:'wrong'}});
    expect(wrong.statusCode).toBe(401);
    const login=await server.inject({method:'POST',url:'/api/login',headers,payload:{email,password}});
    expect(login.statusCode).toBe(200);
    expect(login.json()).toEqual({email,character:saved});
    expect(String(login.headers['set-cookie']).split(';')[0]).not.toEqual(cookie);
  } finally {
    await server.close();
  }
},15000);
