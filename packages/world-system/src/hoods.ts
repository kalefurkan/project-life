import type {HoodZone,Point,Rect,WorkZone} from '@life/shared';

/** The city: one big grid of neighbourhoods. Çınar is drawn by hand, all others are built here from a short plan. */
export type Face=0|1|2|3;
export type Item=Rect&{kind:string;h:number;face:Face;seed:number;flat?:boolean;name?:string;room?:string};
export type Road={x:number;z:number;length:number;width:number;along:'x'|'z'};
/** A break in the border strip, as wide as `half`*2, where a road passes into the next plot. */
/** How a road crosses a border: plain, under a hill, over water, or beneath a raised road. */
export type Crossing='road'|'tunnel'|'bridge'|'viaduct';
export type Opening={side:Face;from:number;to:number;gate:number;kind:Crossing};
export type Gate={to:HoodZone;side:Face;pair:number;at:Point;spawn:Point;h:number};
export type Garage={id:string;name:string;stand:Point;sign:Point;bays:{x:number;z:number;h:number}[]};
export type Spec={id:HoodZone;name:string;theme:string;about:string;col:number;row:number;roadsX:number[];roadsZ:number[];plan:string[];sea?:boolean;cutNorth?:boolean;rooms?:string[];ground?:'grass'|'sand'|'paving'|'dry';woods?:'leafy'|'pine'|'few';
  /** A growth area: roads, a station and building plots, no services; not a neighbourhood. */
  growth?:boolean;
  /** A place people visit for work or fun; no character is born here. */
  niche?:boolean};
export type Hood=Spec&{items:Item[];roads:Road[];trees:Point[];lamps:[number,number,number][];cars:{x:number;z:number;ry:number;color:number;kind:string}[];hub:Point;station:Point;garage:Garage;
  doors:{room:string;at:Point}[];gates:Gate[];openings:Opening[];walks:Point[][];spots:Record<string,{kind:string;at:Point;stand:Point}>;street:Record<string,{at:Point;stand:Point}>;courier:{id:string;name:string;point:Point}[];site:{depot:Point;staging:Point};places:Record<'sport'|'social'|'rest',Point>;solids:Rect[]};

/** Streets and houses of a neighbourhood end at `hoodEdge`; its plot reaches to `plotEdge`, where the next plot begins. */
export const hoodEdge={x:46,z:38};
export const plotEdge={x:52,z:44};
/** Where a neighbourhood lies on the one map of the city. */
export const offsetOf=(id:HoodZone):Point=>({x:specOf[id].col*plotEdge.x*2,z:specOf[id].row*plotEdge.z*2});
export const seaStart=17;
const ex0=46,ez0=38;
const dice=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const grid=[-23,0,23], lines=[-19,0,19], shore=[-20,2];
const n=(id:string)=>`n_${id}` as HoodZone;
/** Capital letters fill a block with buildings, small letters are landmarks; H is the hub with station and car park. */
export const specs:Spec[]=[
  // North: hills, fields and energy.
  {id:n('karacam'),name:'Karaçam',theme:'Orman',about:'Çam ormanı, ahşap kulübeler ve patikalar',col:0,row:0,roadsX:[0],roadsZ:[0,19],plan:['KN','KH','KS'],woods:'pine'},
  {id:n('maden'),name:'Kömürtepe',theme:'Maden',about:'Maden ocağı, kuyu kulesi ve işçi evleri',col:1,row:0,roadsX:[-23,0,23],roadsZ:lines,plan:['mmFF','RRFF','RSHW','CCRR'],rooms:['w_mine'],ground:'dry',woods:'few'},
  {id:n('baraj'),name:'Baraj',theme:'Enerji',about:'Baraj, türbinler ve rüzgâr tarlası',col:2,row:0,roadsX:[-23,0,23],roadsZ:[0,19],cutNorth:true,plan:['d','eSHA','RRSR']},
  {id:n('goknar'),name:'Göknar',theme:'Dağ',about:'Dağ otelleri ve seyir terasları',col:3,row:0,roadsX:[-23,0,23],roadsZ:[0],plan:['GKKN','KSHG'],woods:'pine'},
  {id:n('baglar'),name:'Bağlar',theme:'Bağ',about:'Üzüm bağları ve taş evler',col:4,row:0,roadsX:[0],roadsZ:lines,plan:['XX','OO','XH','OX']},
  {id:n('harman'),name:'Harmanlı',theme:'Tarım',about:'Tarlalar, seralar ve ahırlar',col:5,row:0,roadsX:[-23,23],roadsZ:[0],plan:['fRJ','CHJ'],rooms:['w_farm'],ground:'dry'},
  // Second row: learning, homes and industry.
  {id:n('bilgi'),name:'Bilgi Tepesi',theme:'Kampüs',about:'Üniversite kampüsü, yurtlar ve kütüphane',col:0,row:1,roadsX:grid,roadsZ:lines,plan:['UUPA','UQLA','SAHS','AAPA']},
  {id:n('yesilvadi'),name:'Yeşilvadi',theme:'Banliyö',about:'Bahçeli villalar ve göletler',col:1,row:1,roadsX:grid,roadsZ:lines,plan:['VVVV','VLPV','VVHS','VVVV']},
  {id:'ihlamur',name:'Ihlamur',theme:'İstasyon',about:'Eski tren istasyonu, tuğla evler ve pazar',col:2,row:1,roadsX:grid,roadsZ:[0,19],cutNorth:true,plan:['r','ORHS','RROP'],rooms:['w_rail']},
  {id:n('demirkoy'),name:'Demirköy',theme:'Sanayi',about:'Fabrikalar, bacalar ve atölyeler',col:3,row:1,roadsX:grid,roadsZ:lines,plan:['FFWF','FWFF','WSHW','RRAF'],rooms:['w_workshop','w_bakery'],ground:'dry',woods:'few'},
  {id:n('hangar'),name:'Ambarlı',theme:'Lojistik',about:'Depolar, tır parkı ve kargo merkezi',col:4,row:1,roadsX:grid,roadsZ:lines,plan:['WWYW','WYWW','SWHW','YWWR'],rooms:['w_depot','w_garage'],ground:'dry',woods:'few'},
  {id:n('gokkapi'),name:'Gökkapı',theme:'Havaalanı',about:'Pist, terminal, kule ve hangarlar',col:5,row:1,roadsX:[0],roadsZ:[9.6,26.2],cutNorth:true,plan:['a','RH','RS'],rooms:['w_airport'],woods:'few'},
  // Middle: the centre.
  {id:n('devre'),name:'Devre',theme:'Teknopark',about:'Cam ofisler, laboratuvarlar ve veri merkezi',col:0,row:2,roadsX:grid,roadsZ:lines,plan:['BBTB','BPQB','BBHS','AABB'],ground:'grass'},
  {id:n('cumhuriyet'),name:'Cumhuriyet',theme:'Kamu',about:'Geniş meydan, kamu binaları ve anıt',col:1,row:2,roadsX:grid,roadsZ:lines,plan:['IIAA','IQQI','SIHI','AAPS'],ground:'paving'},
  {id:'district',name:'Çınar',theme:'Merkez mahalle',about:'Çarşı, park, okul ve belediye',col:2,row:2,roadsX:[],roadsZ:[],plan:[]},
  {id:n('kuleler'),name:'Kuleler',theme:'Metropol',about:'Gökdelenler, alışveriş merkezi ve ışıklı caddeler',col:3,row:2,roadsX:grid,roadsZ:lines,plan:['TTTT','TQMT','TTHT','MTTT'],ground:'paving',woods:'few'},
  {id:n('altinkopru'),name:'Altınköprü',theme:'Metropol',about:'Finans kuleleri ve iş merkezleri',col:4,row:2,roadsX:grid,roadsZ:lines,plan:['TBTT','BTTQ','TTHB','GTBT'],ground:'paving',woods:'few'},
  {id:n('zafer'),name:'Zafer',theme:'Spor',about:'Stadyum, spor salonları ve koşu yolu',col:5,row:2,roadsX:[0,23],roadsZ:[0,19],plan:['sPA','SHA','ASP'],rooms:['w_fire']},
  // Fourth row: old town, health, high life.
  {id:n('tashan'),name:'Taşhan',theme:'Eski şehir',about:'Taş evler, kapalı çarşı ve dar sokaklar',col:0,row:3,roadsX:grid,roadsZ:lines,plan:['OOOO','OzQO','OSHz','OOPO'],ground:'paving'},
  {id:n('sifa'),name:'Şifa',theme:'Sağlık',about:'Hastane kampüsü, helikopter pisti ve eczaneler',col:1,row:3,roadsX:grid,roadsZ:lines,plan:['EEPA','EhLA','SAHE','AASA']},
  {id:n('yildiz'),name:'Yıldız',theme:'Metropol',about:'Konut kuleleri ve asma bahçeler',col:2,row:3,roadsX:grid,roadsZ:lines,plan:['AATA','TPLT','ATHS','TAAT'],ground:'grass'},
  {id:n('isiklar'),name:'Işıklar',theme:'Metropol',about:'Tabelalar, sinemalar, oteller ve gece hayatı',col:3,row:3,roadsX:grid,roadsZ:lines,plan:['MGST','TMQG','SGHM','TSGT'],ground:'paving',woods:'few'},
  {id:n('nobettepe'),name:'Nöbettepe',theme:'Askerî',about:'Kışla, tören alanı ve garnizon evleri',col:4,row:3,roadsX:grid,roadsZ:lines,plan:['DDWN','DQDN','SRHD','RRNN'],rooms:['w_barracks'],woods:'pine',ground:'dry'},
  {id:n('perde'),name:'Perde',theme:'Kültür',about:'Müze, tiyatro, lunapark ve dönme dolap',col:5,row:3,roadsX:grid,roadsZ:lines,plan:['ZPAZ','lQZS','SZHA','APZS'],ground:'paving'},
  // South: the sea.
  {id:n('marti'),name:'Martı',theme:'Balıkçı',about:'Balıkçı barınağı, ağlar ve renkli evler',col:0,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['CCOC','CSHC','CbbC']},
  {id:n('kumsal'),name:'Kumsal',theme:'Plaj',about:'Plaj, şemsiyeler ve yazlık evler',col:1,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['VGSG','RSHR','kkkk'],ground:'sand'},
  {id:n('yelken'),name:'Yelken',theme:'Marina',about:'Yatlar, iskeleler ve kordon',col:2,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['AGTA','GSHA','yyyS'],ground:'paving'},
  {id:n('liman'),name:'Demirliman',theme:'Liman',about:'Konteyner limanı, vinçler ve yük gemileri',col:3,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['RRSW','RSHR','pppp'],rooms:['w_port'],ground:'dry',woods:'few'},
  {id:n('pruva'),name:'Pruva',theme:'Tersane',about:'Kuru havuz, kızaklar ve gemi vinçleri',col:4,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['FWRF','RSHF','gggW'],ground:'dry',woods:'few'},
  {id:n('burun'),name:'Fenerburnu',theme:'Burun',about:'Deniz feneri, kayalıklar ve taş evler',col:5,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['NOCR','OSHO','NcNN']},
  // The east column: places people come to for work, sport and a good time; nobody is born here (city overhaul 5).
  {id:n('osb'),name:'Organize Sanayi',theme:'OSB',about:'Organize sanayi bölgesi: fabrikalar, depolar ve tır yolları',col:6,row:1,roadsX:grid,roadsZ:lines,plan:['FFWF','FWFF','WFHF','FFWY'],niche:true,ground:'dry',woods:'few'},
  {id:n('gokyuzu'),name:'Gökyüzü',theme:'Plaza',about:'Gökdelenler, plazalar ve cam kuleler',col:6,row:2,roadsX:grid,roadsZ:lines,plan:['TTBT','TQTT','TTHT','BTTT'],niche:true,ground:'paving',woods:'few'},
  {id:n('arena'),name:'Arena',theme:'Spor ve sosyal',about:'Halı saha, basketbol, tenis ve voleybol sahaları; kafeler ve park',col:6,row:3,roadsX:grid,roadsZ:lines,plan:['oSnS','jSHA','SQjS','nGoA'],niche:true,ground:'grass'},
  {id:n('begonvil'),name:'Begonvil',theme:'Villa',about:'Deniz kıyısında bahçeli villalar',col:6,row:4,roadsX:grid,roadsZ:shore,sea:true,plan:['VVVV','VLHV','kVVk'],niche:true,ground:'grass'},
  // Growth areas on the green land north of the city (§18): plots for new buildings, reached from the neighbourhoods beside them.
  ...([['yeniufuk','Yeni Ufuk'],['filizli','Filizli'],['fidanlik','Fidanlık'],['tomurcuk','Tomurcuk'],['gelecek','Gelecektepe'],['kuzeyyaka','Kuzeyyaka']] as const).map(([id,name],col):Spec=>
    ({id:`g_${id}`,name,theme:'Gelişim alanı',about:'Satılık arsalar; burada yapılan her bina kenti büyütür',col,row:-1,roadsX:grid,roadsZ:lines,plan:['____','____','__H_','____'],growth:true,woods:'few'})),
];
// Çınar's streets are hand-made and do not sit on the usual grid. Every plot in its column takes its north–south streets
// and every plot in its row its east–west streets, so each crossing runs straight on into the neighbour's street.
const cinarX:Record<number,number>={[-23]:-26,23:27}, cinarZ:Record<number,number>={[-19]:-21.5,0:3,19:22.8};
for(const spec of specs) if(spec.id!=='district') {
  if(spec.col===2) spec.roadsX=spec.roadsX.map(x=>cinarX[x]??x);
  if(spec.row===2) spec.roadsZ=spec.roadsZ.map(z=>cinarZ[z]??z);
}
/** The ten regions of the starting city (§27). Every neighbourhood belongs to one; growth areas are the building region. */
export const regions={
  center:{name:'Şehir merkezi',color:'#c0504a'},residential:{name:'Konut bölgesi',color:'#3f9a9a'},commerce:{name:'Ticaret bölgesi',color:'#4a5a9a'},
  industry:{name:'Sanayi bölgesi',color:'#8a6f5f'},public:{name:'Kamu kurumları bölgesi',color:'#7b8894'},education:{name:'Eğitim bölgesi',color:'#8a6fb0'},
  farming:{name:'Tarım bölgesi',color:'#b59a3f'},construction:{name:'İnşaat bölgesi',color:'#c9823f'},social:{name:'Park ve sosyal alanlar',color:'#6aa83a'},
  transport:{name:'Ulaşım merkezi',color:'#4f7fae'},
} as const;
export type RegionId=keyof typeof regions;
const regionTable:Record<string,RegionId>={
  district:'center',
  n_yesilvadi:'residential',n_yildiz:'residential',n_marti:'residential',n_burun:'residential',n_begonvil:'residential',
  n_kuleler:'commerce',n_altinkopru:'commerce',n_isiklar:'commerce',n_tashan:'commerce',n_devre:'commerce',n_gokyuzu:'commerce',
  n_demirkoy:'industry',n_osb:'industry',n_maden:'industry',n_baraj:'industry',n_pruva:'industry',
  n_cumhuriyet:'public',n_sifa:'public',n_nobettepe:'public',
  n_bilgi:'education',
  n_harman:'farming',n_baglar:'farming',
  n_zafer:'social',n_perde:'social',n_arena:'social',n_kumsal:'social',n_yelken:'social',n_karacam:'social',n_goknar:'social',
  ihlamur:'transport',n_hangar:'transport',n_gokkapi:'transport',n_liman:'transport',
};
/** The region a neighbourhood or growth area belongs to. */
export const regionOf=(id:HoodZone):RegionId=>specs.find(spec=>spec.id===id)?.growth?'construction':regionTable[id]??'residential';
/** The neighbourhoods. Growth areas are outdoor zones too, but no one lives in them and they offer no services. */
export const hoodIds=specs.filter(spec=>!spec.growth).map(spec=>spec.id);
/** Where a new character may be born: every neighbourhood except the niche ones. */
export const birthIds=specs.filter(spec=>!spec.growth&&!spec.niche).map(spec=>spec.id);
export const growthIds=specs.filter(spec=>spec.growth).map(spec=>spec.id);
/** Every outdoor zone of the city: neighbourhoods and growth areas. */
export const zoneIds=specs.map(spec=>spec.id);
export const specOf=Object.fromEntries(specs.map(spec=>[spec.id,spec])) as Record<HoodZone,Spec>;
export const isOutdoor=(zone:string):zone is HoodZone=>Object.hasOwn(specOf,zone);

const districtRoads={roadsX:[-26,27],roadsZ:[3,-21.5,22.8]};
const roadsOf=(s:Spec)=>s.id==='district'?districtRoads:s;
const neighbourOf=(s:Spec,side:Face)=>specs.find(o=>o.col===s.col+[0,1,0,-1][side]&&o.row===s.row+[1,0,-1,0][side]);
/**
 * The roads that meet at a border: up to two pairs, each the closest of the roads still free on both sides (one road
 * crosses one border once). The bend between a pair is on the owner's plot. Both plots find the same pairs in the same
 * order, so `pair` names the same crossing from either side.
 */
export const linksPerBorder=2;
function meets(a:Spec,side:Face) {
  const b=neighbourOf(a,side);
  if(!b||side===0&&b.cutNorth||side===2&&a.cutNorth) return [];
  const key=side%2?'roadsZ':'roadsX' as const;
  const pairs=roadsOf(a)[key].flatMap(m=>roadsOf(b)[key].map(o=>({m,o,off:Math.abs(m-o)+Math.abs(m)*.01+Math.abs(o)*.01}))).sort((x,y)=>x.off-y.off);
  const first=side<2?a:b, owner=first.id==='district'?(first===a?b:a):first;
  const atOf=(pair:{m:number;o:number})=>owner===a?pair.o:pair.m;
  const chosen:typeof pairs=[];
  // Only streets that meet head on are joined: a crossing never needs a bend, so both sides line up exactly.
  for(const pair of pairs) if(chosen.length<linksPerBorder&&chosen.every(c=>c.m!==pair.m&&c.o!==pair.o)&&Math.abs(pair.m-pair.o)<.01) chosen.push(pair);
  const flipped=new Set<typeof pairs[number]>();
  return chosen.map((p,pair)=>{const owns=(owner===a)!==flipped.has(p);return {to:b,mine:p.m,other:p.o,owns,at:owns?p.o:p.m,pair};});
}
/**
 * Every plot gets its own street plan: a street that crosses no border moves a few metres off the common grid, so no
 * two neighbourhoods share the same blocks. Streets that cross a border keep their place, so both sides still meet.
 */
const linkedOf=(s:Spec)=>{
  const x=new Set<number>(),z=new Set<number>();
  for(const side of [0,1,2,3] as Face[]) for(const m of meets(s,side)) (side%2?z:x).add(m.mine);
  return {x,z};
};
const taken=new Set([-26,-23,0,23,27,-21.5,-19,3,19,22.8,9.6,26.2,-20,2]);
{
  const before=new Map(specs.map(s=>[s.id,linkedOf(s)]));
  specs.forEach((s,i)=>{
    if(s.id==='district'||s.growth) return;
    const roll=dice(i*104729+7), linked=before.get(s.id)!;
    // Landmarks keep their parts in fixed places, so the streets around them stay put; other blocks give or take a few metres.
    const nearLandmark=(axis:'x'|'z',k:number)=>s.plan.some((line,r)=>axis==='x'?!(r===0&&s.cutNorth)&&/[a-zH]/.test((line[k]??'')+(line[k+1]??'')):r===k||r===k+1?/[a-zH]/.test(line):false);
    const shift=(list:number[],keep:Set<number>,low:number,high:number,fixed:number[],axis:'x'|'z')=>{
      const out=[...list];
      out.forEach((v,k)=>{
        if(keep.has(v)||fixed.includes(v)||nearLandmark(axis,k)) return;
        const a=k>0?out[k-1]:low, b=k<out.length-1?out[k+1]:high, ga=v-a, gb=b-v;
        for(let t=0;t<6;t++) {
          const w=v+[-7,-5.5,-4,-2.5,2.5,4,5.5,7][Math.floor(roll()*8)];
          if(!taken.has(w)&&w-a>=15&&b-w>=15) {out[k]=w;return;}
        }
      });
      return out;
    };
    s.roadsX=shift(s.roadsX,linked.x,-ex0,ex0,[],'x');
    s.roadsZ=shift(s.roadsZ,linked.z,-ez0,s.sea?seaStart:ez0,[...(s.sea?[s.roadsZ[s.roadsZ.length-1]]:[]),...(s.cutNorth?[s.roadsZ[0]]:[])],'z');
  });
}
/** Which ends of each street meet a neighbour's street: those ends must reach the border. */
const links=new Map(specs.map(s=>[s.id,(()=>{const ends={n:new Set<number>(),s:new Set<number>(),w:new Set<number>(),e:new Set<number>()};
  for(const side of [0,1,2,3] as Face[]) for(const m of meets(s,side)) ends[(['s','e','n','w'] as const)[side]].add(m.mine);return ends;})()]));
const lane=2.7;
const hills=['Orman','Dağ','Maden'], water=['Balıkçı','Plaj','Marina','Liman','Tersane','Burun','Enerji'], dense=['Metropol','Teknopark','Sanayi','Lojistik','İstasyon','Kamu'];
/** The same answer from both plots: it depends only on the two themes, the side and which crossing it is. */
export function crossingOf(a:Spec,b:Spec,side:Face,pair:number):Crossing {
  const themes=[a.theme,b.theme];
  if(themes.some(t=>hills.includes(t))) return 'tunnel';
  if(themes.every(t=>water.includes(t))&&side%2===1||themes.includes('Enerji')) return 'bridge';
  if(pair===1&&themes.every(t=>dense.includes(t)||t==='Merkez mahalle')) return 'viaduct';
  return 'road';
}
/** Gates and openings of a plot; the same code serves Çınar and the built neighbourhoods. */
export function bordersOf(spec:Spec) {
  const gates:Gate[]=[],openings:Opening[]=[], {x:px,z:pz}=plotEdge;
  for(const side of [0,1,2,3] as Face[]) for(const m of meets(spec,side)) {
    openings.push({side,from:Math.min(m.mine,m.owns?m.at:m.mine)-lane,to:Math.max(m.mine,m.owns?m.at:m.mine)+lane,gate:m.at,kind:crossingOf(spec,m.to,side,m.pair)});
    const p=(away:number):Point=>side===0?{x:m.at,z:pz-away}:side===1?{x:px-away,z:m.at}:side===2?{x:m.at,z:-pz+away}:{x:-px+away,z:m.at};
    gates.push({to:m.to.id,side,pair:m.pair,at:p(.8),spawn:p(1.6),h:[Math.PI/2,Math.PI,-Math.PI/2,0][side]});
  }
  return {gates,openings};
}
/** The closed parts of the border strip. `edge` is where the streets end. */
export function borderSolids(openings:Opening[],edge:Point):Rect[] {
  const out:Rect[]=[], {x:px,z:pz}=plotEdge;
  for(const side of [0,1,2,3] as Face[]) {
    const across=side%2===0, half=across?px:pz, inner=across?edge.z:edge.x, outer=across?pz:px, thick=outer-inner, mid=(inner+outer)/2*(side===0||side===1?1:-1);
    // The strip is closed except at each opening on this side.
    const cuts=openings.filter(item=>item.side===side).sort((x,y)=>x.from-y.from), parts:[number,number][]=[];
    let start=-half;
    for(const o of cuts) {parts.push([start,o.from]);start=Math.max(start,o.to);}
    parts.push([start,half]);
    for(const [a,b] of parts) if(b>a) out.push(across?{x:(a+b)/2,z:mid,w:b-a,d:thick}:{x:mid,z:(a+b)/2,w:thick,d:b-a});
  }
  return out;
}

type Size={w:[number,number];d:[number,number];h:[number,number]};
/** Every building model: how much ground it takes and how tall it gets. */
export const buildingKinds:Record<string,Size>={
  tower:{w:[8,10],d:[7,8.2],h:[15,24]},twin:{w:[10,12],d:[6.5,8],h:[14,22]},spire:{w:[7,8.5],d:[7,8.2],h:[16,27]},
  slab:{w:[10,14],d:[6,7.5],h:[11,16]},flats:{w:[7,9],d:[6.5,8],h:[8,12]},row:{w:[5,6.5],d:[6,7],h:[5.5,7]},villa:{w:[7,9],d:[6,7.5],h:[5,6.4]},
  cottage:{w:[5,6.5],d:[5,6],h:[3.8,4.8]},stone:{w:[4.5,6.5],d:[5.5,7],h:[5,8]},cabin:{w:[5,6.5],d:[5,6],h:[4,5]},shop:{w:[6,8],d:[5.5,7],h:[4.2,6.2]},
  mall:{w:[12,16],d:[7.5,9],h:[7,9]},office:{w:[8,11],d:[6.5,8],h:[8,14]},lab:{w:[9,12],d:[7,8.5],h:[6,8]},hotel:{w:[8,11],d:[7,8.2],h:[12,18]},
  warehouse:{w:[10,14],d:[7.5,9],h:[5.5,7]},works:{w:[10,14],d:[7.5,9],h:[6,8]},silo:{w:[6,7],d:[6,7],h:[8,11]},barn:{w:[7,9],d:[6,7],h:[5,6]},greenhouse:{w:[8,11],d:[5,6],h:[3,3.4]},
  faculty:{w:[11,15],d:[7.5,9],h:[7,9]},civic:{w:[11,15],d:[7.5,9],h:[7,9]},clinic:{w:[11,15],d:[7.5,9],h:[8,12]},hall:{w:[11,15],d:[7.5,9],h:[6.5,8.5]},barracks:{w:[11,15],d:[6,7],h:[4.5,5.5]},
};
const fills:Record<string,string[]>={T:['tower','twin','spire','tower'],A:['flats','slab','flats'],R:['row'],V:['villa'],C:['cottage'],O:['stone'],K:['cabin'],S:['shop'],M:['mall'],B:['office','lab'],G:['hotel'],
  W:['warehouse'],F:['works','silo','works'],J:['barn','greenhouse'],U:['faculty'],I:['civic'],E:['clinic'],Z:['hall'],D:['barracks']};
const names:Record<string,string[]>={shop:['Fırın','Manav','Kitabevi','Eczane','Kasap','Çiçekçi','Terzi','Kafe','Lokanta','Kırtasiye'],mall:['Alışveriş Merkezi','Çarşı','Pasaj'],hotel:['Otel','Palas'],faculty:['Fakülte','Kütüphane','Laboratuvar'],
  civic:['Adliye','Vergi Dairesi','Nüfus Dairesi','Bakanlık'],clinic:['Poliklinik','Acil','Tıp Merkezi'],hall:['Müze','Tiyatro','Sinema','Konser Salonu'],lab:['Veri Merkezi','Ar-Ge'],warehouse:['Depo'],works:['Fabrika'],barracks:['Koğuş','Yemekhane']};

/** What Çınar has, every neighbourhood has: shops, schools, offices and the workplaces of everyday professions. */
const homes=['flats','slab','hotel','row','villa','cabin','cottage','stone'], works_=['works','warehouse','barn','silo'], offices=['office','civic','tower','twin','spire','lab','hall','faculty','barracks'];
export const services:[room:string,want:string[],name:string][]=[
  ['market',['shop','stone','mall'],'Market'],['lodging',homes,'Konaklama'],['jobs',offices,'İş Bulma Merkezi'],['school',['faculty','civic','barracks','hall'],'Okul'],['barber',['shop','row','stone','cottage'],'Berber'],
  ['office',offices,'Ofis'],['police',['civic','barracks','office'],'Polis Merkezi'],['university',['faculty','lab','hall'],'Üniversite'],['w_hospital',['clinic','office','civic'],'Hastane'],
  ['w_bank',['office','tower','civic','shop'],'Banka'],['w_hall',['civic','hall','office'],'Belediye'],['w_cafe',['shop','stone','cottage'],'Kafe'],['w_restaurant',['shop','mall','stone'],'Restoran'],
  ['w_site',works_,'Şantiye ofisi'],['w_hotel',['hotel','tower',...homes],'Otel'],['w_factory',works_,'Fabrika'],['w_gallery',['shop','mall','warehouse'],'Araç Galerisi'],['w_station',['civic','office','barracks'],'Karakol'],
  ['w_government',['civic','office','hall'],'Kamu Yönetimi'],['w_court',['civic','hall','office'],'Adliye'],['w_plaza',offices,'Plaza'],
];

/** `calm` builds without cut streets and loose spacing: the fallback when the lively plan leaves a service without a house. */
function build(spec:Spec,index:number,calm=false):Hood {
  const roll=dice(index*7919+17), {x:ex,z:ez}=hoodEdge, {roadsX,roadsZ}=spec;
  const items:Item[]=[],trees:Point[]=[],solids:Rect[]=[],cars:Hood['cars']=[],spots:Hood['spots']={};
  const top=spec.cutNorth?roadsZ[0]:-ez, bottom=spec.sea?roadsZ[roadsZ.length-1]:ez, ends=links.get(spec.id)!;
  // Each strip between two east–west streets gets its own north–south streets: they move a few metres or drop out, so
  // blocks are staggered and of mixed sizes. Only a street piece that meets a neighbour at the border keeps its place,
  // and pieces beside landmarks or the hub keep theirs, because those keep their parts in fixed places.
  const zs=[-ez,...roadsZ,spec.sea?seaStart:ez];
  const letterAt=(r:number,c:number)=>r===0&&spec.cutNorth?spec.plan[0]?.[0]??'N':spec.plan[r]?.[c]??'N';
  const single=(r:number)=>r===0&&!!spec.cutNorth;
  const loose=(l:string)=>!!fills[l]||'NPYX_'.includes(l), joinable=(l:string)=>!!fills[l]||l==='N';
  const streetRoll=dice(index*15485863+101);
  const strips=zs.slice(0,-1).map((z0,r)=>{
    const z1=zs[r+1], inside=!single(r)&&z0>=top-.1&&z1<=bottom+.1;
    const cuts:{x:number;at:number}[]=[];
    if(!inside) return {z0,z1,cuts};
    let dropped=false;
    roadsX.forEach((base,k)=>{
      const a=letterAt(r,k), b=letterAt(r,k+1), prev=cuts.length?cuts[cuts.length-1].x:-ex, next=k<roadsX.length-1?roadsX[k+1]:ex;
      const fixed=calm||!!spec.growth||z0<=top+.1&&(ends.n.has(base)||!!spec.cutNorth)||z1>=bottom-.1&&(ends.s.has(base)||!!spec.sea)||!loose(a)||!loose(b);
      if(!fixed&&!dropped&&joinable(a)&&joinable(b)&&streetRoll()<.42) {dropped=true;return;}
      dropped=false;
      let x=base;
      if(!fixed) for(let t=0;t<5;t++) {
        const w=base+[-5,-3.5,-2,2,3.5,5][Math.floor(streetRoll()*6)];
        if(w-prev>=(cuts.length?18.4:12)&&next-w>=(k<roadsX.length-1?18.4:12)) {x=w;break;}
      }
      cuts.push({x,at:k});
    });
    return {z0,z1,cuts};
  });
  // Pieces that line up from one strip to the next run on as one street.
  const pieces:{x:number;z0:number;z1:number}[]=[];
  for(const st of strips) for(const c of st.cuts) {
    const run=pieces.find(p=>Math.abs(p.x-c.x)<.01&&Math.abs(p.z1-st.z0)<.01);
    if(run) run.z1=st.z1; else pieces.push({x:c.x,z0:st.z0,z1:st.z1});
  }
  const roads:Road[]=[...roadsZ.map(z=>({x:0,z,length:ex*2,width:4.4,along:'x' as const})),...pieces.map(p=>({x:p.x,z:(p.z0+p.z1)/2,length:p.z1-p.z0,width:4.4,along:'z' as const}))];
  const between=(a:number,b:number)=>a+(b-a)*roll(), pickOne=<T>(list:readonly T[])=>list[Math.floor(roll()*list.length)];
  const put=(kind:string,x:number,z:number,w:number,d:number,h:number,face:Face=0,extra:Partial<Item>={})=>{const item={kind,x,z,w,d,h,face,seed:Math.floor(roll()*1e6),...extra};items.push(item);return item;};
  const tree=(x:number,z:number)=>{if(items.every(i=>i.flat||Math.abs(i.x-x)>i.w/2+.9||Math.abs(i.z-z)>i.d/2+.9)) trees.push({x,z});};
  let hubCell:Rect={x:0,z:0,w:12,d:8};
  const north=spec.cutNorth?0:-1;
  const blocks=strips.flatMap((st,row)=>{
    const z0=st.z0+(row>0?5.2:2), z1=st.z1-(row<roadsZ.length?5.2:2), roadNorth=row>0, roadSouth=row<roadsZ.length;
    if(single(row)) return [{letter:letterAt(row,0),row,x0:-ex+2,x1:ex-2,z0,z1,roadNorth,roadSouth,cell:{x:0,z:(z0+z1)/2,w:ex*2-4,d:z1-z0}}];
    // A strip outside the reach of north–south streets (beside the sea) keeps the common columns.
    const cuts=st.cuts.length||!roadsX.length?st.cuts:roadsX.map((x,at)=>({x,at,open:true}));
    const edges=[{x:-ex,at:-1,road:false},...cuts.map(c=>({x:c.x,at:c.at,road:true})),{x:ex,at:roadsX.length,road:false}];
    return edges.slice(0,-1).map((e,i)=>{
      const f=edges[i+1], x0=e.x+(e.road?5.2:2), x1=f.x-(f.road?5.2:2);
      const counts=new Map<string,number>();for(let c=e.at+1;c<=f.at;c++) {const l=letterAt(row,c);counts.set(l,(counts.get(l)??0)+(fills[l]?2:1));}
      const letter=[...counts].sort((p,q)=>q[1]-p[1])[0]?.[0]??'N';
      return {letter,row,x0,x1,z0,z1,roadNorth,roadSouth,cell:{x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0}};
    });
  });
  // A neighbourhood with few blocks needs every metre of them for its services.
  const sparse=calm||blocks.filter(b=>fills[b.letter]).length<5;
  for(const b of blocks) {
    const {letter,row,x0,x1,z0,z1,roadNorth,roadSouth,cell}=b;
      if(letter==='H') {hubCell=cell;continue;}
      const scatter=(count:number,margin=.6)=>{for(let i=0;i<count;i++) tree(x0+margin+roll()*(cell.w-margin*2),z0+margin+roll()*(cell.d-margin*2));};
      if(fills[letter]) {
        // Wide blocks hold two rows; a block with one road has both rows looking at it.
        const deep=cell.d>=19, through=roadNorth&&roadSouth, single:Face=roadSouth&&(row>=1?roll()>.35||!roadNorth:true)?0:roadNorth?2:0, rows:Face[]=deep?[0,2]:[single];
        for(const slot of rows) {
          const face=deep&&!through?(roadSouth?0:2):slot;
          const avail=deep?cell.d/2-1.4:cell.d;
          // Each street front starts, steps back and breaks off in its own way, so no two blocks look alike.
          const terrace=letter==='O'||letter==='R', step=terrace?.5:1.6;
          for(let x=x0+(sparse?0:terrace?between(0,1):between(0,3));;) {
            const kind=pickOne(fills[letter]),size=buildingKinds[kind];
            const left=x1-x, w=Math.min(between(...size.w),left);
            if(w<Math.min(size.w[0]*.8,5)) break;
            const d=Math.min(between(...size.d),avail),h=between(...size.h);
            const back=sparse?0:Math.min(between(0,step),Math.max(0,avail-d-.2)), z=slot===0?z1-.2-back-d/2:z0+.2+back+d/2;
            put(kind,x+w/2,z,Math.round(w*10)/10,Math.round(d*10)/10,Math.round(h*10)/10,face,names[kind]?{name:pickOne(names[kind])}:{});
            // Gardens behind and a gap beside every building.
            if(avail-d>2.4) tree(x+w/2+between(-1,1),slot===0?z0+between(.6,1.4):z1-between(.6,1.4));
            x+=w+(terrace?(sparse?.1:between(.1,.6)):(letter==='T'?2.2:1.9)*(sparse?1:between(.7,1.6)));
            // Now and then a gap with a tree: a yard, a passage or an empty lot.
            if(!terrace&&!sparse&&roll()<.18&&x1-x>9) {const gap=between(3,6);tree(x+gap/2,slot===0?z1-1.4:z0+1.4);x+=gap;}
          }
        }
        if(!deep&&cell.d>14) scatter(Math.round(cell.w*cell.d/(spec.woods==='few'?60:30)));
      } else if(letter==='N') scatter(Math.round(cell.w*cell.d/(spec.woods==='pine'?9:14)));
      else if(letter==='_') put('lot',cell.x,cell.z,cell.w-1.2,cell.d-1.2,0,0,{flat:true,name:'Arsa'});
      else if(letter==='P') {put('park',cell.x,cell.z,cell.w,cell.d,0,0,{flat:true});for(const sx of [-1,1]) for(const sz of [-1,1]) {tree(cell.x+sx*(cell.w/2-1),cell.z+sz*(cell.d/2-1));tree(cell.x+sx*(cell.w/4),cell.z+sz*(cell.d/2-1.1));}}
      else if(letter==='Q') {put('square',cell.x,cell.z,cell.w,cell.d,0,0,{flat:true});put(spec.theme==='Kamu'||spec.theme==='Askerî'?'monument':'fountain',cell.x,cell.z,3.4,3.4,4.6);for(const sx of [-1,1]) for(const sz of [-1,1]) tree(cell.x+sx*(cell.w/2-1.2),cell.z+sz*(cell.d/2-1.2));}
      else if(letter==='L') {put('lake',cell.x,cell.z,cell.w-2.4,cell.d-2.4,0);for(const sx of [-1,1]) for(const sz of [-1,1]) trees.push({x:cell.x+sx*(cell.w/2-.5),z:cell.z+sz*(cell.d/2-.5)});}
      else if(letter==='Y') {
        put('parking',cell.x,cell.z,cell.w,cell.d,0,0,{flat:true});
        for(let x=x0+2;x<x1-1;x+=3) if(roll()>.35) cars.push({x,z:z0+2.6,ry:Math.PI/2,color:pickOne([0xb8483c,0xe9e4da,0x2f78b0,0x55685f,0x3a3f46,0xd9a441]),kind:pickOne(['truck','van','car','car','pickup'])});
      } else if(letter==='X') {
        const rows=Math.max(1,Math.floor(cell.d/9)),cols=Math.max(1,Math.floor(cell.w/12));
        for(let a=0;a<cols;a++) for(let b=0;b<rows;b++) put(spec.theme==='Bağ'?'vineyard':'field',x0+cell.w*(a+.5)/cols,z0+cell.d*(b+.5)/rows,cell.w/cols-1.6,cell.d/rows-1.6,0,0,{flat:true});
      } else landmark(letter,cell);
  }
  /** A landmark keeps its parts in fixed places inside its block. */
  function landmark(letter:string,c:Rect) {
    const left=c.x-c.w/2,up=c.z-c.d/2;
    const spot=(key:string,kind:string,x:number,z:number,sx:number,sz:number)=>{spots[key]??={kind,at:{x,z},stand:{x:sx,z:sz}};};
    if(letter==='a') {
      put('runway',0,-29,90,9,0,0,{flat:true});put('apron',0,-13,90,18,0,0,{flat:true});
      put('terminal',-2,2.6,34,6,7.5,2);put('controltower',24,1.6,5,5,17);put('hangarhall',-37,-1,13,10,8,2);put('hangarhall',37,-1,13,10,8,2);
      put('airliner',-18,-11,13,12,4.6,2);put('airliner',10,-11,13,12,4.6,2);put('propplane',30,-13,7,7,2.6,2);put('helicopter',-34,-14,6,3,3);
      for(const x of [-9,0,20]) put('baggage',x,-6.4,4.2,1.4,1.2);put('fueltruck',-26.5,-11,2,5,2.4);
      spot('plane','plane',-18,-11,-9.6,-11);spot('gatejob','plane',10,-11,18.6,-11);
    } else if(letter==='t') {put('parking',c.x,c.z,c.w,c.d,0,0,{flat:true});for(let x=left+2;x<left+c.w-1;x+=3) cars.push({x,z:c.z,ry:Math.PI/2,color:pickOne([0xb8483c,0xe9e4da,0x2f78b0,0x3a3f46]),kind:pickOne(['car','suv','taxi','car'])});}
    else if(letter==='m') {
      if(items.some(i=>i.kind==='headframe')) {put('spoil',c.x,c.z,c.w-3,c.d-4,4.5);return;}
      put('headframe',c.x-3,c.z-1,4,4,12);put('conveyor',c.x+4,c.z-2.5,7,1.6,3.4);put('minecart',c.x-2,c.z+c.d/2-1,2.4,1.4,1.2);
      spot('cart','cart',c.x-2,c.z+c.d/2-1,c.x+.2,c.z+c.d/2-1);spot('timber','timber',c.x-3,c.z-1,c.x-3,c.z+1.9);
    } else if(letter==='d') {put('reservoir',0,-28,91,18,0);put('damwall',0,-16.5,91,5,7.5);put('powerhouse',-14,-8,16,6,5,0);put('substation',14,-8,14,6,4);}
    else if(letter==='e') {for(const [x,z] of [[left+6,up+3],[c.x,up+c.d-3],[left+c.w-6,up+3]]) put('windmill',x,z,2,2,16);put('solar',left+c.w*.72,up+c.d-3.4,12,5,1.6);}
    else if(letter==='f') {
      put('field',c.x,up+6,c.w-2,10,0,0,{flat:true});put('field',c.x,up+18,c.w-2,10,0,0,{flat:true});put('tractor',c.x-2,up+25.6,3.4,2,2);put('pen',c.x+4.6,up+26,6,3.6,1);
      spot('tractor','tractor',c.x-2,up+25.6,c.x-2,up+27.6);spot('animals','animals',c.x+4.6,up+26,c.x+4.6,up+28.7);spot('field','field',c.x,up+18,c.x,up+18);
    } else if(letter==='r') {
      put('rails',0,-31,91,6,0);put('platform',0,-25.6,60,4,.4);put('stationhall',0,-15,20,7,7,0);put('watertower',-30,-15,4,4,9);put('signalbox',28,-15,4,4,6);put('square',0,-7.6,40,6,0,0,{flat:true});
      put('trainstop',0,-21.5,14,1.2,2.6);
      spot('train','train',0,-25.6,0,-22.9);spot('signal','signal',28,-15,28,-12.2);spot('track','track',10,-22.6,10,-22.6);
      for(const x of [-18,-13,13,18]) trees.push({x,z:-12});
    } else if(letter==='s') {put('stadium',c.x,c.z,c.w-3,c.d-3,9,0);}
    else if(letter==='z') {put('bazaar',c.x,c.z,c.w-.6,c.d-1,5.6,0);}
    else if(letter==='h') {put('helipad',c.x,c.z,c.w-2,c.d-.6,0,0,{flat:true});put('helicopter',c.x,c.z,6,3,3);}
    else if(letter==='l') {put('ferris',c.x-3,c.z-.5,9,3,13);put('carousel',c.x+5,c.z,4.6,4.6,4);}
    else if(letter==='b') {put('pier',c.x,seaStart+6,3,14,0);put('fishboat',c.x-4.2,seaStart+4,2.4,5.4,3);put('fishboat',c.x+4.4,seaStart+7,2.4,5.4,3);put('nets',c.x-4,c.z+1,4,1.6,1.4);put('icehouse',c.x+3.6,c.z-1,5,4,3.6,2);}
    else if(letter==='k') {for(let x=left+1.6;x<left+c.w;x+=3.4) {put('sunbed',x,c.z-1.5+(Math.round(x)%2),1.8,1.2,2.4);}put('sand',c.x,c.z+1,c.w+6,c.d+2,0,0,{flat:true});if(c.x<0&&c.x>-20) put('beachbar',c.x,up+1.6,5,2.4,3.2,0);}
    else if(letter==='y') {put('pier',c.x,seaStart+7,2.4,15,0);for(const [dx,dz] of [[-3.4,4],[-3.4,10],[3.4,4],[3.4,10]]) put('yacht',c.x+dx,seaStart+dz,2.6,5,8);put('promenade',c.x,c.z,c.w,c.d,0,0,{flat:true});for(const t of [-1,1]) tree(c.x+t*4,up+1.2);}
    else if(letter==='p') {
      const lane=Math.round(c.x/23);
      put('quaycrane',c.x,c.z+3.4,7,3,16);for(let a=0;a<3;a++) for(let b=0;b<2;b++) put('containers',left+2.2+a*(c.w-4.4)/2,up+1.4+b*2.1,4,1.8,[2.4,4.8,7.2][(a+b)%3]);
      if(lane===-1||c.x<-20&&!items.some(i=>i.kind==='cargoship')) put('cargoship',c.x+12,seaStart+8,40,8,9);
      if(c.x>20) put('tanker',c.x-2,seaStart+10,22,7,6);
      spot('crane','crane',c.x,c.z+3.4,c.x,c.z+1.2);spot('ship','ship',c.x+8,seaStart+4,c.x+5.4,c.z+4.6);spot('containers','containers',left+2.2,up+3.5,left+2.2,up+5.2);spot('boat','boat',c.x-6,seaStart+2,c.x-5.6,c.z+4.6);
    } else if(letter==='g') {if(c.x<-20) {put('hull',c.x+11,seaStart+8,24,7,8);}put('gantry',c.x,c.z+1,9,3,14);put('plates',c.x-4,up+1.2,3,1.6,1);}
    else if(letter==='o') {
      // Two five-a-side pitches under floodlights.
      for(const sx of [-1,1]) put('pitch',c.x+sx*c.w/4,c.z,c.w/2-1.6,c.d-2.4,0,0,{flat:true});
      spot('pitch','pitch',c.x,c.z,c.x,c.z+c.d/2-.6);
    } else if(letter==='n') {put('court',c.x-c.w/4,c.z,c.w/2-1.6,c.d-2.4,0,0,{flat:true,name:'basket'});put('court',c.x+c.w/4,c.z,c.w/2-1.6,c.d-2.4,0,0,{flat:true,name:'volley'});}
    else if(letter==='j') {put('court',c.x-c.w/4,c.z,c.w/2-1.6,c.d-2.4,0,0,{flat:true,name:'tennis'});put('court',c.x+c.w/4,c.z,c.w/2-1.6,c.d-2.4,0,0,{flat:true,name:'tennis'});}
    else if(letter==='c') {put('lighthouse',c.x,c.z+1,5,5,17);put('rocks',c.x+6,c.z+2,4,3,1.6);put('rocks',c.x-6,c.z+2.4,4,3,1.6);}
  }
  // The hub: station, car park and a corner for sport and rest.
  const hx=hubCell.x-hubCell.w/2,hz=hubCell.z-hubCell.d/2;
  const station={x:hx+2,z:hz+.2};
  put('station',hx+2,hz+2.4,3.6,2.4,3.4,2);
  const garage:Garage={id:spec.id,name:`${spec.name} Otoparkı`,stand:{x:hx+8.2,z:hz+.1},sign:{x:hx+8.2,z:hz+3},bays:[{x:hx+6.4,z:hz+1.7,h:0},{x:hx+11.3,z:hz+1.7,h:0}]};
  const places={sport:{x:hx+2,z:hz+6.3},social:{x:hx+6.4,z:hz+6.2},rest:{x:hx+10.4,z:hz+6.3}};
  // Services nobody should live without, then the workplaces of this neighbourhood, in the houses closest to the hub.
  const doors:Hood['doors']=[];
  const front=(i:Item)=>{const dz=i.face===0?1:-1;return {x:i.x,z:i.z+dz*(i.d/2+1)};};
  const free=items.filter(i=>buildingKinds[i.kind]&&i.w>=4.4).sort((a,b)=>Math.hypot(a.x-hubCell.x,a.z-hubCell.z)-Math.hypot(b.x-hubCell.x,b.z-hubCell.z));
  const own:Record<string,string>={w_airport:'terminal',w_rail:'stationhall'};
  const shared=new Set<Item>(), missing:string[]=[];
  /** A shop-sized house on free ground, facing a street that runs along x; undefined when there is no room left. */
  const plant=():Item|undefined=>{
    for(const [w,d] of [[6.4,5.6],[5.2,4.8],[4.4,4.2]]) {const item=plantSized(w,d);if(item) return item;}
    return undefined;
  };
  const plantSized=(w:number,d:number):Item|undefined=>{
    const clear=(x:number,z:number)=>
      Math.abs(x)+w/2<ex-1&&Math.abs(z)+d/2<ez-1&&!(spec.sea&&z+d/2>seaStart-1)&&
      items.every(i=>Math.abs(i.x-x)>=i.w/2+w/2+1||Math.abs(i.z-z)>=i.d/2+d/2+1)&&
      (Math.abs(x-hubCell.x)>=hubCell.w/2+w/2+1||Math.abs(z-hubCell.z)>=hubCell.d/2+d/2+1)&&
      roads.every(r=>r.along==='x'?Math.abs(r.z-z)>=d/2+4||Math.abs(r.x-x)>=r.length/2+w/2:Math.abs(r.x-x)>=w/2+4||Math.abs(r.z-z)>=r.length/2+d/2)&&
      trees.length>=0;
    const spots:{x:number;z:number;face:Face;far:number}[]=[];
    for(const r of roads) if(r.along==='x') for(const face of [0,2] as Face[]) {
      // Face 0 looks south (+z): the street is just south of the house.
      for(const gap of [4,5,6,8,10,12,14,17,20]) {
        const z=face===0?r.z-gap-d/2:r.z+gap+d/2;
        for(let x=-ex+w/2+1;x<=ex-w/2-1;x+=.5) if(clear(x,z)) spots.push({x,z,face,far:Math.hypot(x-hubCell.x,z-hubCell.z)+gap*2});
      }
    }
    // The step in front of the door must be free too, or nobody could walk in.
    const doorFree=(p:{x:number;z:number;face:Face})=>{const dz=(p.face===0?1:-1)*(d/2+1);
      return items.every(i=>Math.abs(i.x-p.x)>=i.w/2+.9||Math.abs(i.z-(p.z+dz))>=i.d/2+.9)&&Math.abs(p.z+dz)<ez-1&&!(spec.sea&&p.z+dz>seaStart-1);};
    // No room along a street: anywhere free, looking towards the nearest street.
    if(!spots.some(doorFree)) for(let x=-ex+w/2+1;x<=ex-w/2-1;x+=1) for(let z=-ez+d/2+1;z<=ez-d/2-1;z+=1) if(clear(x,z)) {
      const r=roads.filter(q=>q.along==='x').sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z))[0];
      spots.push({x,z,face:r&&r.z<z?2:0,far:Math.hypot(x-hubCell.x,z-hubCell.z)+40});
    }
    const best=spots.filter(doorFree).sort((a,b)=>a.far-b.far)[0];
    if(!best) return undefined;
    const item=put('shop',best.x,best.z,w,d,4.8,best.face);
    for(let i=trees.length-1;i>=0;i--) if(Math.abs(trees[i].x-item.x)<w/2+.8&&Math.abs(trees[i].z-item.z)<d/2+.8) trees.splice(i,1);
    return item;
  };
  const serve=(room:string,want:string[],name:string)=>{
    const item=free.find(i=>!i.room&&want.includes(i.kind))??free.find(i=>!i.room);
    if(item) {item.room=room;item.name=name;doors.push({room,at:front(item)});return;}
    // No empty house left: a wide one is cut into two houses with a gap between them, each with its own door.
    const wideOnes=free.filter(i=>i.w>=7.6&&!own[i.room??'']).sort((x,y)=>y.w-x.w);
    const cut=wideOnes.find(i=>want.includes(i.kind))??wideOnes[0];
    if(cut) {
      const half=Math.round((cut.w/2-.5)*10)/10, left=cut.x-cut.w/2;
      const twin:Item={...cut,x:left+cut.w-half/2,w:half,seed:cut.seed+1,room:room,name:name||(names[cut.kind]?pickOne(names[cut.kind]):undefined)};
      cut.x=left+half/2;cut.w=half;
      items.push(twin);free.push(twin);
      if(cut.room) {const door=doors.find(d=>d.room===cut.room);if(door) door.at=front(cut);}
      doors.push({room,at:front(twin)});
      return;
    }
    // Nothing to cut: a small new house goes up on empty ground beside a street, as near the hub as there is room.
    const built=plant();
    if(built) {built.room=room;built.name=name||pickOne(names.shop??['Dükkân']);free.push(built);doors.push({room,at:front(built)});return;}
    const alone=free.filter(i=>!shared.has(i)&&!own[i.room??'']);
    const wide=alone.find(i=>want.includes(i.kind))??alone[0];
    if(!wide) {missing.push(room);return;}
    shared.add(wide);
    const door=doors.find(d=>d.room===wide.room)!, gap=Math.min(wide.w/4,2.4), middle=front(wide);
    door.at={x:middle.x-gap,z:middle.z};doors.push({room,at:{x:middle.x+gap,z:middle.z}});
    wide.name=`${wide.name} · ${name}`;
  };
  // Every neighbourhood offers the same services and the same starting work as Çınar; big houses hold two of them side by side.
  if(!spec.growth) for(const room of spec.rooms??[]) {
    const item=items.find(i=>i.kind===own[room]);
    if(item) {item.room=room;item.face=0;doors.push({room,at:{x:item.x,z:item.z+item.d/2+1}});}
    else serve(room,['works','warehouse','barracks','barn','office','hall'],'');
  }
  if(!spec.growth) for(const [room,want,name] of services) serve(room,want,room==='market'?`${spec.name} Market`:name);
  if(!calm&&(shared.size||missing.length)) return build(spec,index,true);
  const {gates,openings}=bordersOf(spec);
  const lamps:Hood['lamps']=[];
  for(const r of roads) for(let o=-r.length/2+5;o<r.length/2-3;o+=9.5) for(const s of [-1,1]) {
    const x=r.along==='x'?r.x+o+(s>0?4:0):r.x+s*3.9,z=r.along==='x'?r.z+s*3.9:r.z+o+(s>0?4:0);
    if(roads.some(q=>q!==r&&(q.along==='x'?Math.abs(z-q.z)<4.6&&Math.abs(x-q.x)<q.length/2+2:Math.abs(x-q.x)<4.6&&Math.abs(z-q.z)<q.length/2+2))) continue;
    if(doors.some(d=>Math.hypot(d.at.x-x,d.at.z-z)<1.4)||Math.hypot(x-garage.stand.x,z-garage.stand.z)<1.2) continue;
    lamps.push([x,z,r.along==='x'?(s>0?Math.PI/2:-Math.PI/2):(s>0?Math.PI:0)]);
  }
  if(spec.sea) solids.push({x:0,z:(seaStart+plotEdge.z)/2,w:plotEdge.x*2,d:plotEdge.z-seaStart});
  solids.push(...borderSolids(openings,hoodEdge));
  solids.push(...items.filter(i=>!i.flat&&!(i.kind==='pier')).map(i=>i.kind==='sunbed'?{x:i.x,z:i.z,w:.5,d:.5}:{x:i.x,z:i.z,w:i.w,d:i.d}));
  const open=trees.filter(t=>doors.every(d=>Math.hypot(d.at.x-t.x,d.at.z-t.z)>1.6)&&Object.values(spots).every(s=>Math.hypot(s.stand.x-t.x,s.stand.z-t.z)>1.4));
  solids.push(...open.map(t=>({...t,w:.65,d:.65})),...cars.map(c=>({x:c.x,z:c.z,w:1.9,d:c.kind==='truck'?4.6:3.4})));
  // People walk along the pavements.
  const walks:Point[][]=[];
  for(const r of roads) for(const s of [-1,1]) if(walks.length<14) {
    const half=r.length/2-6;
    walks.push(r.along==='x'?[{x:r.x-half,z:r.z+s*2.95},{x:r.x+half,z:r.z+s*2.95}]:[{x:r.x+s*2.95,z:r.z-half},{x:r.x+s*2.95,z:r.z+half}]);
  }
  if(spec.sea) walks.push([{x:-40,z:seaStart-.7},{x:40,z:seaStart-.7}]);
    const door=(room:string)=>doors.find(d=>d.room===room)?.at??(spec.growth?{x:station.x+4,z:station.z-2.6}:doors.find(d=>d.room===room)!.at);
  // The building site: open ground near its office where material is stored and laid down.
  const taken=[...doors.map(d=>d.at),...Object.values(spots).map(s=>s.stand),...Object.values(places),station,garage.stand,...garage.bays,...gates.map(g=>g.at)];
  const ground:Point[]=[];
  for(let x=-ex+2;x<=ex-2;x+=1) for(let z=-ez+2;z<=ez-2;z+=1) {
    const p={x,z};
    if(solids.some(r=>Math.abs(r.x-x)<r.w/2+1&&Math.abs(r.z-z)<r.d/2+1)||taken.some(t=>Math.hypot(t.x-x,t.z-z)<2.4)) continue;
    if(roads.some(r=>r.along==='x'?Math.abs(r.z-z)<3.2&&Math.abs(r.x-x)<r.length/2:Math.abs(r.x-x)<3.2&&Math.abs(r.z-z)<r.length/2)) continue;
    ground.push(p);
  }
  const near=(to:Point)=>(a:Point,b:Point)=>Math.hypot(a.x-to.x,a.z-to.z)-Math.hypot(b.x-to.x,b.z-to.z);
  const depot=[...ground].sort(near(door('w_site'))).find(p=>ground.some(q=>Math.abs(Math.hypot(q.x-p.x,q.z-p.z)-7)<1))!;
  const staging=ground.filter(q=>Math.abs(Math.hypot(q.x-depot.x,q.z-depot.z)-7)<1).sort(near(door('w_site')))[0];
  const stand=(p:Point)=>({at:p,stand:p});
  const street={square:stand({x:station.x+2.6,z:station.z-.3}),market:stand(door('market')),park:stand(places.sport),garden:stand(places.social),parking:stand(garage.stand),booth:stand(station),jobs:stand({x:station.x-2.6,z:station.z-.3})};
  const courier=spec.growth?[]:[{id:'park',name:`${spec.name} dinlenme alanı`,point:places.rest},{id:'office',name:'Ofis teslimat noktası',point:door('office')},{id:'home',name:'Konaklama önü',point:door('lodging')}];
  return {...spec,openings,street,courier,site:{depot,staging},items,roads,trees:open,lamps,cars,hub:{x:hubCell.x,z:hubCell.z},station,garage,doors,gates,walks,spots,places,solids};
}
const made=new Map<HoodZone,Hood>();
/** Çınar is not in here; it has its own hand-made map. */
export function hood(id:HoodZone) {
  let value=made.get(id);
  if(!value) made.set(id,value=build(specOf[id],specs.findIndex(s=>s.id===id)));
  return value;
}
export const builtHoods=specs.filter(s=>s.id!=='district').map(s=>hood(s.id));
export const roomHosts=Object.fromEntries(builtHoods.flatMap(h=>(h.rooms??[]).map(room=>[room,h.id]))) as Partial<Record<WorkZone,HoodZone>>;
