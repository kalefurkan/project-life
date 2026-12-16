import {designNames} from "./names.mjs";
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const names={
 buildings:'Binalar',interiors:'İç mekân',workrooms:'İş ekipmanı',nature:'Doğa ve sokak',crossings:'Geçişler',
 vehicles:'Araçlar',characters:'Karakterler',uniforms:'Meslek kıyafetleri',roads:'Yollar',evolution:'Bina gelişimi',neighborhoods:'Mahalleler'
};
const titles={...designNames,...JSON.parse(readFileSync(new URL('./uniform-names.json',import.meta.url),'utf8')),
 market_v21:'Çınar Market',bank:'Banka',barber:'Berber',bazaar:'Kapalı çarşı',beachbar:'Sahil büfesi',cafe:'Kafe',estate:'Emlak ofisi',factory:'Fabrika',gallery:'Otomobil galerisi',government:'Kamu yönetimi',hall:'Belediye',home:'Mahalle evi',hospital:'Hastane',jobs:'İş bulma merkezi',k_barn:'Ahır',k_barracks:'Kışla',k_cabin:'Dağ kulübesi',k_civic:'Kamu binası',k_clinic:'Klinik',k_cottage:'Kır evi',k_faculty:'Fakülte',k_flats:'Apartman',k_greenhouse:'Sera',k_hall:'Müze',k_hotel:'Otel',k_lab:'Laboratuvar',k_mall:'Alışveriş merkezi',k_office:'İş merkezi',k_row:'Sıra evler',k_shop:'Mahalle dükkânı',k_silo:'Silo',k_slab:'Konut bloğu',k_spire:'Sivri kule',k_stone:'Taş ev',k_tower:'Gökdelen',k_twin:'İkiz kuleler',k_villa:'Bahçeli villa',k_warehouse:'Depo',k_works:'Üretim tesisi',office:'Ofis',police:'Polis merkezi',residence:'Rezidans',restaurant:'Lokanta',school:'Okul',terrace:'Teraslı evler',university:'Üniversite',villa:'Villa',w_airport:'Havalimanı',w_bakery:'Fırın',w_court:'Adliye',w_depot:'Dağıtım merkezi',w_farm:'Çiftlik',w_fire:'İtfaiye',w_fishmarket:'Balık hali',w_garage:'Garaj',w_mine:'Maden',w_port:'Liman',w_rail:'Tren garı',w_workshop:'Atölye'
};
const items=[];
for(const [group,category] of Object.entries(names)){
 const path='docs/design/'+group+'/index.json';
 if(!existsSync(path))continue;
 for(const m of JSON.parse(readFileSync(path,'utf8'))){
  const name=titles[m.id.replace(/^cb_/,'')]??m.name;
  if(!name)throw Error(m.id);
  items.push({...m,group,category,name});
 }
}
const clips=JSON.parse(readFileSync('docs/design/motion/index.json'));
const movies=clips.map(({id,title})=>`<article><video src="motion/${id}.mp4" aria-label="${title}" controls muted playsinline loop preload="auto"></video><b>${title}</b></article>`).join('');
const lighting=Object.entries({day:'Gündüz',dusk:'Gün batımı',night:'Gece'}).map(([id,title])=>
 `<button><img src="atmosphere/${id}.webp" width="1600" height="1200" alt="${title}"><b>${title}</b></button>`).join('');
const rooms={market:'Market',barber:'Berber',office:'Ofis',school:'Derslik'};
const layouts=Object.entries(rooms).map(([id,title])=>`<button><img src="rooms/${id}.webp" width="1600" height="1200" alt="${title}"><b>${title}</b><span>Yerleşim çalışması</span></button>`).join('');
const cards=items.map(({group,category,id,name,size})=>`<button data-group="${group}" data-search="${name} ${id}"><img loading="lazy" width="640" height="480" src="${group}/${id}.webp" alt="${name}"><b>${name}</b><span>${category} · ${size.map(n=>String(n).replace('.',',')).join(' × ')} m</span></button>`).join('\n');
const categories=[...new Set(items.map(m=>m.group))];
writeFileSync('docs/design/index.html',`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Project Life · Tasarım kataloğu</title>
<style>
*{box-sizing:border-box}body{background:#fbfaf6;color:#163e38;margin:0 auto;max-width:1540px;padding:4vw;font:16px/1.45 system-ui}
header{border-top:6px solid #116c63;padding-top:18px}small{font-weight:750;letter-spacing:2px}h1{font:normal clamp(40px,6vw,84px)/1.06 Georgia;margin:22px 0}
nav{display:flex;gap:12px;flex-wrap:wrap;margin:30px 0 20px;align-items:center}input,select,button{font:inherit;color:inherit;border:1px solid #d8dbd4;border-radius:8px;background:white;padding:12px}
output{margin-left:auto}main,section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:20px}button{text-align:left;cursor:zoom-in;overflow:hidden;padding:0 0 15px}button:hover,button:focus-visible{border-color:#116c63}img{display:block;width:100%;height:auto}span,b{display:block;margin:0 16px}b{font-size:18px;margin-top:12px}span{color:#54655e;font-size:13px}dialog{border:0;border-radius:12px;padding:0 0 22px;color:inherit;width:min(90vw,750px);cursor:zoom-out}dialog::backdrop{background:#10241fd9}dialog img{max-height:72vh;object-fit:contain}p{max-width:68ch}
h2{font:normal clamp(26px,3vw,44px) Georgia;margin:1.1em 0 .5em}
section{grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr))}
section button{border-radius:12px}
dialog{width:min(94vw,1080px)}
#motion{grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}
article{background:white;border:1px solid #d8dbd4;border-radius:12px;overflow:hidden;padding-bottom:16px}
video{display:block;width:100%;aspect-ratio:1}
</style>
<header><small>PROJECT LIFE　 /　 TASARIM İNCELEMESİ</small><h1>Şehrin parçaları</h1>
<p>Çınar Market görsel referansımız. Diğer tasarımlar incelemede. Bir görseli büyütmek için seç, kapatmak için tekrar dokun.</p>
<h2>Mekânlar</h2><section>${layouts}</section>
<p><a href="ui/index.html">Masaüstü ve telefon arayüzü</a></p>
<h2>Günün üç saati</h2><section>${lighting}</section>
<p><a href="atmosphere/sound.md">Ses yerleşimi ve mevcut kayıtlar</a></p>
<h2>Hareketler</h2>
<p>Bir klibi oynatarak hareketi döngüde inceleyebilirsin. Bu çekimlerde karakterler sahne eşyalarından ayrı gösteriliyor.</p>
<section id="motion">${movies}</section>
<h2>Tek tek incele</h2>
<nav><select aria-label="Grup"><option value="">Tüm gruplar</option>${categories.map(k=>'<option value="'+k+'">'+names[k]+'</option>').join('')}</select><input type="search" placeholder="Tasarım ara" aria-label="Tasarım ara"><output></output></nav></header>
<main>${cards}</main><dialog aria-label="Büyük görünüm"></dialog>
<script>
const dialog=document.querySelector('dialog'),cards=[...document.querySelectorAll('main button')],q=document.querySelector('input'),group=document.querySelector('select');
function filter(){let count=0;for(const card of cards){card.hidden=!!(group.value&&group.value!==card.dataset.group)||!card.dataset.search.toLocaleLowerCase('tr').includes(q.value.toLocaleLowerCase('tr').trim());if(!card.hidden)count++}document.querySelector('output').textContent=count+' / '+cards.length+' tasarım'}
q.oninput=group.onchange=filter;filter();
for(const card of document.querySelectorAll('button'))card.onclick=()=>{dialog.replaceChildren(...Array.from(card.children,c=>c.cloneNode(true)));dialog.showModal()};dialog.onclick=()=>dialog.close();
</script></html>`);
writeFileSync('ASSET_CATALOG.md',['# Görsel set incelemesi','','[Görsel katalog](docs/design/index.html) · Ölçüler metre olarak en, yükseklik, derinlik sırasındadır. Onay sütunu görsel değerlendirmeyi gösterir. Unity aktarımı için setin bütünü ayrıca onaylanacak.','','| Tasarım | Grup | Üçgen | Doku | Görsel durum |','|---|---|---:|---|---|',...items.map(m=>`| [${m.name}](${m.path}) | ${m.category} | ${m.triangles} | Düz renk | ${m.id==='cb_market_v21'?'Tarz onaylı':'Taslak'} |`),'','## Hareketler','',...clips.map(c=>`- [${c.title}](docs/design/motion/${c.id}.mp4) · [Blender kaynağı](${c.source}) · ${c.action}`),''].join('\n'));
