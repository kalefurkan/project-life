import {expect,test} from 'vitest';
import {createServer} from '../apps/game-server/src/server';

test('the development API returns the health contract and rejects unknown routes',async()=>{
  const server=createServer();
  try {
    const response=await server.inject({method:'GET',url:'/health'});
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({status:'ok',mode:'local'});
    expect((await server.inject({method:'GET',url:'/players'})).statusCode).toBe(404);
  } finally {
    await server.close();
  }
});
