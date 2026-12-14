import {defineConfig} from 'vite';
import {readdir,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {deflateSync} from 'node:zlib';
import {brand} from '@life/game-config';

const escapeMarkup=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const palette=Object.entries(brand.palette).map(([token,color])=>`--${token}:${color}`).join(';');
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function pngChunk(type:string,data:Buffer) {
  const name=Buffer.from(type),body=Buffer.concat([name,data]);let crc=0xffffffff;
  for(const byte of body)crc=crcTable[(crc^byte)&255]!^(crc>>>8);
  const checksum=Buffer.alloc(4);checksum.writeUInt32BE((crc^0xffffffff)>>>0);
  const length=Buffer.alloc(4);length.writeUInt32BE(data.length);
  return Buffer.concat([length,body,checksum]);
}
function appIcon(size:number) {
  const rgba=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const background=rgba(brand.palette.accent),ink=rgba(brand.palette.ink),pixels=Buffer.alloc(size*(size*4+1));
  const center=(size-1)/2,radius=size*.235;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const px=x+.5,py=y+.5,dx=px-center,dy=py-center,r=Math.hypot(dx,dy),cornerRadius=size*.22;
    const qx=Math.abs(dx)-(center-cornerRadius),qy=Math.abs(dy)-(center-cornerRadius);
    const rounded=Math.hypot(Math.max(qx,0),Math.max(qy,0))<=cornerRadius;
    let star=r<size*.09;
    for(let i=0;i<8&&!star;i++){const angle=Math.PI*i/4,along=dx*Math.cos(angle)+dy*Math.sin(angle),across=Math.abs(-dx*Math.sin(angle)+dy*Math.cos(angle));star=along>=size*.07&&along<=radius&&across<size*.047;}
    const offset=y*(size*4+1)+1+x*4,color=star?ink:background;
    pixels[offset]=color[0]!;pixels[offset+1]=color[1]!;pixels[offset+2]=color[2]!;pixels[offset+3]=rounded?255:0;
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(pixels)),pngChunk('IEND',Buffer.alloc(0))]);
}
const icon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${brand.palette.accent}"/>
  <text x="32" y="43" text-anchor="middle" font-family="sans-serif" font-size="38" fill="${brand.palette.ink}">${escapeMarkup(brand.mark)}</text>
</svg>`;

function projectLifePwa() {
  let base='/';
  let outDir='';
  let isBuild=false;
  return {
    name:'project-life-pwa',
    configResolved(config:{base:string;build:{outDir:string};command:'build'|'serve'}) { base=config.base;outDir=resolve(config.build.outDir);isBuild=config.command==='build'; },
    transformIndexHtml(html:string) {
      if(!isBuild) return html;
      const manifestPath=`${base}manifest.webmanifest`;
      return {html,tags:[
        {tag:'link',attrs:{rel:'manifest',href:manifestPath}},
        {tag:'link',attrs:{rel:'apple-touch-icon',href:`${base}icons/app-192.png`}},
      ]};
    },
    async closeBundle() {
      if(!isBuild) return;
      const icons=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${brand.palette.accent}"/><text x="256" y="350" text-anchor="middle" font-family="sans-serif" font-size="310" font-weight="700" fill="${brand.palette.ink}">${escapeMarkup(brand.mark)}</text></svg>`;
      const iconDir=resolve(outDir,'icons');
      await mkdir(iconDir,{recursive:true});
      await writeFile(resolve(iconDir,'app.svg'),icons);
      await writeFile(resolve(iconDir,'app-192.png'),appIcon(192));
      await writeFile(resolve(iconDir,'app-512.png'),appIcon(512));
      const manifest={
        id:base, name:brand.name, short_name:brand.name, description:brand.description,
        lang:'tr-TR', start_url:base, scope:base, display:'standalone',
        background_color:brand.palette.background, theme_color:brand.palette.theme,
        icons:[192,512].map(size=>({src:`${base}icons/app-${size}.png`,sizes:`${size}x${size}`,type:'image/png',purpose:'any maskable'})),
      };
      await writeFile(resolve(outDir,'manifest.webmanifest'),JSON.stringify(manifest,null,2));
      const entries=await readdir(outDir,{recursive:true,withFileTypes:true});
      const files=entries.filter(entry=>entry.isFile()).map(entry=>{
        const path=entry.parentPath===outDir?entry.name:`${entry.parentPath.slice(outDir.length+1)}/${entry.name}`;
        return `${base}${path.split('\\').join('/')}`;
      });
      const cacheKey='project-life-'+files.join('|').split('').reduce((hash,char)=>Math.imul(hash^char.charCodeAt(0),16777619)>>>0,2166136261).toString(16);
      const worker=`const CACHE=${JSON.stringify(cacheKey)};\nconst BASE=${JSON.stringify(base)};\nconst ASSETS=${JSON.stringify([...new Set(files)])};\n`+
        `self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));\n`+
        `self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('project-life-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));\n`+
        `self.addEventListener('fetch',event=>{const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin)return;if(url.pathname.includes('/api/')||url.pathname.includes('/rooms/'))return;if(request.mode==='navigate'){event.respondWith(fetch(request).catch(()=>caches.match(BASE).then(response=>response||Response.error())));return;}event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.ok&&response.type==='basic'){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}return response;})));});\n`;
      await writeFile(resolve(outDir,'sw.js'),worker);
    },
  };
}


export const securityHeaders={
  'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob: ws: wss:; worker-src 'self' blob:; media-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
};

export default defineConfig(({mode})=>({
  plugins:[projectLifePwa(),{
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
  // §42: what a production host must send with the built files; `vite preview` sends it too (see DEPLOYMENT.md).
  preview:{headers:securityHeaders},
  // §40: the management panel is a second page of the same app.
  build:{rollupOptions:{input:{main:resolve(import.meta.dirname,'index.html'),admin:resolve(import.meta.dirname,'admin.html')}}},
  server:{
    // Quick tunnels for testing from other networks (see DEPLOYMENT.md). Add your own host with LIFE_ALLOWED_HOSTS=a.example.com,b.example.com.
    allowedHosts:['.trycloudflare.com','.ngrok-free.app','.ngrok.app',...(process.env.LIFE_ALLOWED_HOSTS?.split(',')??[])],
    proxy:{
    '/api':process.env.LIFE_API_ORIGIN ?? 'http://127.0.0.1:3001',
    // Colyseus matchmaking and sockets: /rooms/... -> the room server without the prefix.
    '/rooms':{target:process.env.LIFE_ROOM_ORIGIN ?? 'http://127.0.0.1:2567',ws:true,rewrite:path=>path.replace(/^\/rooms/,'')},
  }},
}));
