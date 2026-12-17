// Which approved model stands where. Positions, sizes and seeds come from packages/world-system; this file only names the
// model (docs/design catalogue id) for each thing, with the same choices as the web client (art/props.ts, art/city/hood.ts,
// art/rooms-q.ts). It never changes a collision area: everything here is drawing only.
const r=n=>Math.round(n*1000)/1000;
const deg=a=>r(a*180/Math.PI);
export const dice=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

// ---- rooms ----------------------------------------------------------------------------------------------------------
const set=(art,turn=0,copies=1)=>({art,turn,copies});
// Vehicles at a work place are the street vehicles themselves.
const spotArt=kind=>({car:'vh_car',taxi:'vh_taxi',patrol:'vh_police',truck:'vh_truck',engine:'vh_fire'})[kind]??'wk_'+kind;
const classroom=(desk,chairs)=>({solids:[...Array(6).fill(set(desk)),set('in_teacher_desk'),set('in_bookshelf'),set('in_bookshelf')],chairs});
/** By the order of `solid` in world-system, which is fixed there by name (shelves, decor.market, ...). */
const rooms={
  market:{solids:[set('in_gondola_a',0,4),set('in_gondola_c',0,3),set('in_gondola_a',0,3),set('in_checkout_a'),set('in_fridge_b',0,7),set('in_produce',1,6),set('in_deli',3),set('in_drinks',3),set('in_bread_rack',1)],
    extra:[['in_baskets',-1.9,3.9,0],['in_trolley',-2.9,3.8,1],['in_plant_a',5.2,4.1,0]]},
  barber:{solids:[set('in_station_a'),set('in_station_c'),set('in_barber_chair_a',2),set('in_barber_chair_c',2),set('in_wait_a'),set('in_product_stand',2),set('in_wash')],
    extra:[['in_plant_a',-3.9,3.1,0],['in_plant_b',-3.9,-3.2,0],['in_barber_pole',3.9,3.1,0]]},
  office:{solids:[set('in_desk_a'),set('in_desk_b'),set('in_desk_c'),...Array(3).fill(set('in_low_cab_a')),set('in_printer'),set('in_filing',3),set('in_sofa_a')],
    extra:[...[-3,0,3].map(x=>['in_office_chair_b',x,-.4,2]),['in_coffee_table',-3.6,3.6,0],['in_cooler',4.95,2.6,0],['in_plant_a',4.9,4.8,0],['in_plant_b',-4.9,1.8,0],['in_plant_c',-2.9,-4.9,0]]},
  lodging:{solids:[set('in_bed_a'),set('in_wardrobe_a'),null,set('in_kitchen_a'),set('in_work_desk')],
    extra:[['in_nightstand',-2.95,-2.7,0],['in_school_chair_b',.35,-2.35,2],['in_plant_a',3.2,2.9,0],['in_plant_b',-3.2,2.9,0]]},
  school:classroom('in_class_desk_a','in_school_chair_a'),jobs:classroom('in_class_desk_a','in_school_chair_b'),
  police:classroom('in_class_desk_b','in_school_chair_a'),university:classroom('in_class_desk_b','in_office_chair_a'),
};
/** {solids:[{art,turn,copies}|null], extra:[{art,x,z,turn}]}; turn counts quarter turns the way `face` does. */
export function roomDressing(W,id) {
  const work=W.workRooms?.[id];
  if(work) {
    const spots=Object.values(work.spots);
    return {solids:spots.filter(s=>W.furniture[s.kind][0]>0).map(s=>set(spotArt(s.kind))),
      // Things on the floor (a train track, a field) take no floor space but are drawn at their natural size.
      extra:spots.filter(s=>W.furniture[s.kind][0]===0&&s.kind!=='floor').map(s=>({art:'wk_'+s.kind,x:r(s.at.x),z:r(s.at.z),turn:0}))};
  }
  if(W.isHome(id)) {
    const plan=W.homePlans[id];
    return {solids:[...plan.walls.map(()=>null),set('in_kitchen_a',1),null],
      extra:[{art:'in_plant_a',x:r(plan.edge.x-.5),z:r(plan.edge.z-.5),turn:0}]};
  }
  const own=rooms[id];
  const extra=[...(own.extra??[]),...(own.chairs?[...W.classSeats.map(s=>[own.chairs,s.x,s.z,2]),['in_plant_a',-5,4.4,0],['in_plant_b',5,4.4,0]]:[])];
  return {solids:own.solids,extra:extra.map(([art,x,z,turn])=>({art,x:r(x),z:r(z),turn}))};
}

// ---- streets --------------------------------------------------------------------------------------------------------
const pieceRoad=4.4, pieceLength=8;          // the road set (tools/design-review/roads.py): carriageway width, piece length
/**
 * Road modules laid over the streets of the world data. The carriageway keeps its width; junction pieces sit on the
 * crossings and straight pieces (one of them a zebra crossing) fill the stretches between.
 */
function roadPieces(list,openings,plot) {
  const out=[], horizontal=q=>q.along==='x', nodes=new Map();
  const ends=q=>{
    const x=horizontal(q), mid=x?q.x:q.z, across=x?q.z:q.x, edge=x?plot.x:plot.z;
    let a=mid-q.length/2, b=mid+q.length/2;
    // A street that goes on into the next neighbourhood reaches the border of the plot.
    for(const o of openings) if((o.side%2===1)===x&&across>o.from&&across<o.to) {if(o.side<2) b=edge; else a=-edge;}
    return {a,b};
  };
  for(const h of list) if(horizontal(h)) for(const v of list) if(!horizontal(v)) {
    const he=ends(h), ve=ends(v), x=v.x, z=h.z;
    if(x<he.a-.5||x>he.b+.5||z<ve.a-.5||z>ve.b+.5) continue;
    const arm=pieceLength/2, west=x-he.a>arm, east=he.b-x>arm, north=z-ve.a>arm, south=ve.b-z>arm;
    const sides=[south,east,north,west], open=sides.filter(Boolean).length;
    const node={x,z,sx:v.width/pieceRoad,sz:h.width/pieceRoad};
    nodes.set(h,[...(nodes.get(h)??[]),{at:x,half:arm*node.sx}]);nodes.set(v,[...(nodes.get(v)??[]),{at:z,half:arm*node.sz}]);
    if(open===4) out.push({art:'rd_junction',x:r(x),z:r(z),turn:0,sx:r(node.sx),sz:r(node.sz)});
    // `rd_corner` is the T piece: a street through and one arm, which points to the model's +x (east) when not turned.
    else {const closed=sides.indexOf(false), arm=(closed+2)%4, turn=[270,0,90,180][arm], odd=turn%180!==0;
      out.push({art:'rd_corner',x:r(x),z:r(z),turn,sx:r(odd?node.sz:node.sx),sz:r(odd?node.sx:node.sz)});}
  }
  for(const q of list) {
    const x=horizontal(q), {a,b}=ends(q), cuts=(nodes.get(q)??[]).sort((m,n)=>m.at-n.at);
    let from=a;
    for(const stop of [...cuts.map(c=>({a:c.at-c.half,b:c.at+c.half})),{a:b,b}]) {
      const gap=stop.a-from;
      if(gap>.05) {
        const n=Math.max(1,Math.round(gap/pieceLength)), l=gap/n, zebra=cuts.length&&n>1?Math.floor(n/2):-1;
        for(let i=0;i<n;i++) {
          const at=from+(i+.5)*l;
          out.push({art:i===zebra?'rd_crosswalk':'rd_straight',x:r(x?at:q.x),z:r(x?q.z:at),turn:x?90:0,sx:r(q.width/pieceRoad),sz:r(l/pieceLength)});
        }
      }
      from=Math.max(from,stop.b);
    }
  }
  return out;
}

// ---- planting and street furniture ----------------------------------------------------------------------------------
const broad=['nt_broad_a','nt_broad_b','nt_broad_c','nt_poplar','nt_broad_a','nt_birch','nt_fruit','nt_broad_b','nt_broad_c'];
function tree({x,z},i,palm=false) {
  const roll=dice(i*977+13), kind=i%7, s=.95+roll()*.35, turn=roll()*6;
  const art=palm?'nt_palm':kind===3||kind===6?(i%2?'nt_pine_b':'nt_pine_a'):i%11===5?(i%2?'nt_autumn_red':'nt_autumn'):broad[Math.floor(i/7)%broad.length];
  return {art,x:r(x),z:r(z),turn:deg(turn),s:r(s)};
}
const bush=(x,z,i,s=1)=>({art:i%2?'nt_bush_flower':'nt_bush',x:r(x),z:r(z),turn:deg(dice(i*31+5)()*6),s:r(s)});
const rock=(x,z,i)=>({art:i%2?'nt_rock_b':'nt_rock_a',x:r(x),z:r(z),turn:deg(i*1.7),s:r(.8+(i%3)*.2)});
const put=(art,x,z,ry=0,extra={})=>({art,x:r(x),z:r(z),turn:deg(ry),...extra});

const districtLamps=[
  ...[-20,-13,-5,4,13,20].map(x=>[x,5.35,Math.PI/2]),...[-44,-36,-30,31,38,45].map(x=>[x,5.4,Math.PI/2]),
  ...Array.from({length:12},(_,i)=>[-43+i*7.8,-18.9,Math.PI/2]),...Array.from({length:12},(_,i)=>[-45+i*8.2,20.2,-Math.PI/2]),
  ...[-34,-11,-3,9,16,34].map(z=>[-23.5,z,Math.PI]),...[-34,-11,-3,9,16,34].map(z=>[24.5,z,0]),
  [-7.2,-4.6,0],[5.2,-4.6,Math.PI],[-9,12,0],[-3,7.7,-Math.PI/2],[-3,16.4,Math.PI/2],[-19.5,30,0],[-1,33,Math.PI],[-11,28.4,-Math.PI/2],
];
/** Plants and street furniture never stand on a carriageway, in front of a door or in a garage bay. */
function clearOf(W,id,list) {
  const keep=[...W.doorsOf(id).map(d=>d.at),...W.garagesOf(id).flatMap(g=>[g.stand,...g.bays]),...W.gatesOf(id).map(g=>g.at)];
  const street=(x,z,m)=>list.some(q=>q.along==='x'?Math.abs(z-q.z)<q.width/2+m&&Math.abs(x-q.x)<q.length/2:Math.abs(x-q.x)<q.width/2+m&&Math.abs(z-q.z)<q.length/2);
  return (x,z,margin=1.7)=>!street(x,z,margin)&&keep.every(p=>Math.hypot(p.x-x,p.z-z)>2);
}

/** Landmarks of the world data for which the approved set has a model of the same thing. */
const landmarks={containers:['wk_containers',0],rocks:['nt_rock_b',0],minecart:['wk_cart',0],tractor:['vh_tractor',90],fueltruck:['vh_tanker',0],fishboat:['wk_boat',90]};
export function itemArt(item) {
  if(item.kind==='building') return {art:({barn:'cb_k_barn',greenhouse:'cb_k_greenhouse',site:''})[item.key]??'cb_'+item.key};
  const byRoom={w_port:'w_port',w_mine:'w_mine',w_rail:'w_rail',w_fire:'w_fire',w_airport:'w_airport',w_workshop:'w_workshop',w_bakery:'w_bakery',w_depot:'w_depot',w_garage:'w_garage',w_court:'w_court',w_farm:'w_farm'}[item.room];
  if(byRoom) return {art:'cb_'+byRoom};
  const named={icehouse:'cb_w_fishmarket',beachbar:'cb_beachbar',bazaar:'cb_bazaar',stationhall:'cb_w_rail',terminal:'cb_w_airport'}[item.kind];
  if(named) return {art:named};
  if(landmarks[item.kind]) return {art:landmarks[item.kind][0],turn:landmarks[item.kind][1]};
  return {art:'cb_k_'+item.kind};
}

/** Everything drawn on the streets of one neighbourhood that is not a building: {art,x,z,turn (degrees, like ry in the web client),s?,sx?,sz?,text?}. */
export function hoodDecor(W,id) {
  const centre=id==='district', h=centre?null:W.hood(id), list=centre?W.roads:h.roads, openings=W.openingsOf(id), out=roadPieces(list,openings,W.plotEdge);
  const free=clearOf(W,id,list), lampList=centre?districtLamps:h.lamps;
  if(centre) W.trees.forEach((t,i)=>out.push(tree(t,i)));
  else {
    const roll=dice(h.col*31+h.row*7+5), palms=['Plaj','Marina','Villa','Burun'].includes(h.theme), rocky=['Orman','Dağ','Maden','Burun'].includes(h.theme);
    h.trees.forEach((t,i)=>{const k=i+Math.floor(roll()*5);out.push(tree(t,h.woods==='pine'?k*7+3:k,palms&&i%3===0));if(rocky&&i%5===2) out.push(rock(t.x+.9,t.z-.6,i));});
  }
  for(const [x,z,ry] of lampList) out.push(put('sf_lamp',x,z,ry));
  if(centre) {
    for(const [x,z,ry] of [[-4.6,-4.6,0],[-.2,-4.6,0],[-5.6,.6,Math.PI],[5.2,-1.6,-Math.PI/2],[-6.2,9.6,0],[-.6,14.2,Math.PI],[-5.6,14.2,Math.PI],[-18,28.4,0],[-8,28,0],[-3,38.6,Math.PI],[-17,38.9,Math.PI]]) out.push(put('sf_bench',x,z,ry));
    out.push(put('sf_bench',W.activitySpots.rest.x-.35,W.activitySpots.rest.z,Math.PI/2));
    for(const [x,z] of [[-3.4,-4.6],[5.5,.4],[-8.6,5.5],[21.4,5.6],[-28.2,0],[30,0]]) out.push(put('sf_bin',x,z));
    for(const [x,z] of [[-21.6,5.4],[21.4,5.4],[-29.2,-16],[29.9,8]]) out.push(put('sf_hydrant',x,z));
    for(const [x,z] of [[-19.9,9.4],[-10.2,17.8],[-20,17.8],[-5,-8.4],[4.6,-8.4],[-18,-7.6],[18.4,-8]]) out.push(bush(x,z,Math.abs(Math.round(x*7+z*3))));
    // The building site is not a building: the approved site equipment stands on its lot.
    const site=W.buildings.find(b=>b.id==='site');
    if(site) for(const [art,x,z,ry] of [['wk_formwork',-1.6,-1,0],['wk_crane',2.6,-2.2,0],['wk_wall',-1.4,1.6,0],['wk_materials',2.2,.6,0],['wk_mixer',2.4,2.4,0],['wk_rebar',-1.4,-2.8,0]]) out.push(put(art,site.x+x,site.z+z,ry));
    for(const c of W.parkedCars) out.push(put('vh_'+c.kind,c.x,c.z,c.ry,{color:c.color}));
  } else {
    const {rest}=h.places;
    out.push(put('sf_bench',rest.x-.35,rest.z,Math.PI/2),put('sf_bin',rest.x+1.2,rest.z+1));
    for(const c of h.cars) out.push(put('vh_'+c.kind,c.x,c.z,c.ry,{color:c.color}));
  }
  // Bushes fill gardens and verges, as many as keep a chunk cheap to draw.
  const roll=dice(centre?7:h.col*13+h.row*29+3), solid=W.solid[id], water=centre?[W.lake]:[], bushes=[];
  for(let i=0;i<260&&bushes.length<48;i++) {
    const x=(roll()-.5)*88, z=(roll()-.5)*72, s=.65+roll()*.5;
    if(h?.sea&&z>W.seaStart-3||W.reservesMunicipalGround(id,x,z)||!free(x,z,2.4)) continue;
    if([...solid,...water,...(h?.items??[])].some(b=>Math.abs(b.x-x)<b.w/2+1.1&&Math.abs(b.z-z)<b.d/2+1.1)) continue;
    bushes.push(bush(x,z,i,s));
  }
  if(!centre) for(const [n,b] of bushes.filter((_,i)=>i%12===5).entries()) if(!h.sea&&n<3) b.art='sf_hydrant',b.s=1;
  out.push(...bushes);
  // How a street crosses the border: plain, under a hill, over water or beneath a raised road.
  const inner=centre?W.districtEdge:W.hoodEdge, ry=[0,Math.PI/2,Math.PI,-Math.PI/2];
  for(const o of openings) if(o.kind!=='road') {
    const across=o.side%2===0, sign=o.side<2?1:-1, i=across?inner.z:inner.x, outer=across?W.plotEdge.z:W.plotEdge.x, c=(o.from+o.to)/2;
    const v=o.kind==='tunnel'?i*sign+sign*4.5:(i+outer)/2*sign;
    out.push(put('cx_'+o.kind,across?c:v,across?v:c,ry[o.side]));
  }
  // A sign bridge over the road tells which neighbourhood comes next.
  for(const g of W.gatesOf(id)) {
    const across=g.side%2===0, x=across?g.at.x:Math.sign(g.at.x)*(inner.x-(centre?1:.5)), z=across?Math.sign(g.at.z)*(inner.z-(centre?1:.5)):g.at.z;
    out.push(put('cx_gantry',x,z,across?0:Math.PI/2,{text:W.specOf[g.to].name,face:[2,3,0,1][g.side]}));
  }
  // One street name sign where the first two streets meet.
  const j=W.junctionsOf(list)[0];
  if(j) out.push(put('rd_street_sign',j.x+j.halfZ+.9,j.z+j.halfX+.9,0,{text:W.specOf[id].name}));
  return out;
}
