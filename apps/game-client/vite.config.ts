import {defineConfig} from 'vite';

export default defineConfig(({mode})=>({
  base:mode==='pages'?'./':'/',
  server:{proxy:{
    '/api':process.env.LIFE_API_ORIGIN ?? 'http://127.0.0.1:3001',
    // Colyseus matchmaking and sockets: /rooms/... -> the room server without the prefix.
    '/rooms':{target:process.env.LIFE_ROOM_ORIGIN ?? 'http://127.0.0.1:2567',ws:true,rewrite:path=>path.replace(/^\/rooms/,'')},
  }},
}));
