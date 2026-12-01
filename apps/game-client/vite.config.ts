import {defineConfig} from 'vite';

export default defineConfig(({mode})=>({
  base:mode==='pages'?'./':'/',
  server:{
    // Quick tunnels for testing from other networks (see DEPLOYMENT.md). Add your own host with LIFE_ALLOWED_HOSTS=a.example.com,b.example.com.
    allowedHosts:['.trycloudflare.com','.ngrok-free.app','.ngrok.app',...(process.env.LIFE_ALLOWED_HOSTS?.split(',')??[])],
    proxy:{
    '/api':process.env.LIFE_API_ORIGIN ?? 'http://127.0.0.1:3001',
    // Colyseus matchmaking and sockets: /rooms/... -> the room server without the prefix.
    '/rooms':{target:process.env.LIFE_ROOM_ORIGIN ?? 'http://127.0.0.1:2567',ws:true,rewrite:path=>path.replace(/^\/rooms/,'')},
  }},
}));
