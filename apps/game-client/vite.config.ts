import {defineConfig} from 'vite';
import {brand} from '@life/game-config';

const escapeMarkup=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const palette=Object.entries(brand.palette).map(([token,color])=>`--${token}:${color}`).join(';');
const icon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${brand.palette.accent}"/>
  <text x="32" y="43" text-anchor="middle" font-family="sans-serif" font-size="38" fill="${brand.palette.ink}">${escapeMarkup(brand.mark)}</text>
</svg>`;


export default defineConfig(({mode})=>({
  plugins:[{
    name:'project-life-brand',
    transformIndexHtml(html) {
      return {
        html:html.replace('<title></title>',()=>`<title>${escapeMarkup(brand.name)}</title>`),
        tags:[
          {tag:'meta',attrs:{name:'theme-color',content:brand.palette.theme}},
          {tag:'meta',attrs:{name:'description',content:brand.description}},
          {tag:'link',attrs:{rel:'icon',type:'image/svg+xml',href:`data:image/svg+xml,${encodeURIComponent(icon)}`}},
          {tag:'style',children:`:root{${palette}}`},
        ],
      };
    },
  }],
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
