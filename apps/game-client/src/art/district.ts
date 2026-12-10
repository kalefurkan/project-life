import * as T from 'three';
import {activitySpots,buildings,garages,constructionPoints,courierDestinations,fields,fountain,lake,park,parkedCars,reservesMunicipalGround,doorsOf,gatesOf,openingsOf,districtEdge,specOf,roads,starterLodging,trees,edges} from '@life/world-system';
import {bakeShade,dice,Kit} from './kit';
import {paveOpenings} from './city/hood';
import {setReady} from './photo-props';
import {building,parasol,planter,styleOf} from './buildings';
import {streets} from './streets';
import {covered,newCity,placeBuildings,signOf} from './city-q';
import {bench,bin,busStop,bush,car,cat,crate,fence,flowers,hedge,hydrant,jobBoard,lamp,roadSign,tree} from './props';

const curb=0xd6c7ad, walk=0xd9c4a0, grass=0x8fb35a;
export const lamps:[number,number,number][]=[
  ...[-20,-13,-5,4,13,20].map((x):[number,number,number]=>[x,5.35,Math.PI/2]),
  ...[-44,-36,-30,31,38,45].map((x):[number,number,number]=>[x,5.4,Math.PI/2]),
  ...Array.from({length:12},(_,i):[number,number,number]=>[-43+i*7.8,-18.9,Math.PI/2]),
  ...Array.from({length:12},(_,i):[number,number,number]=>[-45+i*8.2,20.2,-Math.PI/2]),
  ...[-34,-11,-3,9,16,34].map((z):[number,number,number]=>[-23.5,z,Math.PI]),
  ...[-34,-11,-3,9,16,34].map((z):[number,number,number]=>[24.5,z,0]),
  [-7.2,-4.6,0],[5.2,-4.6,Math.PI],[-9,12,0],[-3,7.7,-Math.PI/2],[-3,16.4,Math.PI/2],[-19.5,30,0],[-1,33,Math.PI],[-11,28.4,-Math.PI/2],
];
export function district() {
  const k=new Kit();
  const {x:ex,z:ez}=edges.district, W=ex*2, D=ez*2;
  // Ground: a lawn larger than the walkable map, so the world never ends in empty colour.
  for(let i=0;i<7;i++) for(let j=0;j<6;j++) k.flat(grass,(i-3)*W/7,-.02,(j-2.5)*D/6,W/7,D/6,{pat:'grass'});
  paveOpenings(k,openingsOf('district'),districtEdge);
  // Pavements first, then asphalt above them.
  if(newCity) streets(k,roads,{pavement:walk,extend:r=>r.x===8?0:12,segment:18});
  else {
  const sideways:[number,number,number,number][]=[];
  for(const r of roads) for(const side of [-1,1]) {
    const off=side*(r.width/2+.75);
    if(r.along==='x') sideways.push([r.x,r.z+off,r.length+12,1.5]); else sideways.push([r.x+off,r.z,1.5,r.length+(r.x===8?0:12)]);
  }
  for(const [x,z,w,d] of sideways) {
    const n=Math.ceil(Math.max(w,d)/18);
    for(let i=0;i<n;i++) {const o=(i+.5)/n-.5;k.flat(walk,x+(w>d?o*w:0),.05,z+(d>w?o*d:0),w>d?w/n:w,d>w?d/n:d,{pat:'stone'});}
  }
  for(const r of roads) {
    const n=Math.ceil(r.length/16), length=r.length+(r.x===8?0:12), x=r.along==='x';
    for(let i=0;i<n;i++) {const o=((i+.5)/n-.5)*length;k.flat(0x5e5a56,r.x+(x?o:0),x?.07:.074,r.z+(x?0:o),x?length/n:r.width,x?r.width:length/n,{pat:'asphalt'});}
    for(let o=-length/2+1;o<length/2;o+=2.4) {
      const px=r.x+(x?o:0),pz=r.z+(x?0:o);
      if(roads.some(q=>q!==r&&(q.along==='x'?Math.abs(pz-q.z)<q.width/2+1.4&&Math.abs(px-q.x)<q.length/2:Math.abs(px-q.x)<q.width/2+1.4&&Math.abs(pz-q.z)<q.length/2))) continue;
      k.flat(0xf1e6c8,px,.08,pz,x?1.15:.1,x?.1:1.15,{pat:'flat'});
      for(const s of [-1,1]) k.box(curb,px+(x?0:s*(r.width/2+.06)),.06,pz+(x?s*(r.width/2+.06):0),x?2.4:.16,.12,x?.16:2.4,{bevel:.02});
    }
  }
  }
  // Pedestrian crossings.
  const stripes=(x:number,z:number,along:'x'|'z',width:number)=>{for(let i=0;i<Math.floor(width/.56);i++) {const o=(i+.5)*.56-width/2;k.flat(0xf4efe2,along==='x'?x:x+o,.086,along==='x'?z+o:z,along==='x'?1.6:.32,along==='x'?.32:1.6,{pat:'flat'});}};
  for(const x of [-11,-1,12.2]) stripes(x,3,'x',3.2);
  for(const [x,z] of [[-26,.2],[27,.2],[-26,-18.2],[27,-18.2],[-26,19.6],[27,19.6],[8,6.2]]) stripes(x,z,'z',x===8?3:3.8);
  for(const [x,z] of [[-22.6,-21.5],[23.6,-21.5],[-22.6,22.8],[23.6,22.8],[2,-21.5],[4,22.8]]) stripes(x,z,'x',3.8);
  // The square has a warm paving field and a cooler border marking its pedestrian edge.
  const paving=[0xd8a580,0xe1b896,0xc69881,0xd6ab8d,0xe6bd91,0xcf9e87];
  k.flat(0xb49685,-1,.055,-2,14.5,6.6,{pat:'slabs'});
  for(let row=0;row<12;row++) for(let column=0;column<25;column++) {
    k.flat(paving[(column*13+row*7+(column*row)%5)%paving.length],
      -1+(column-12)*.54,.058,-2+(row-5.5)*.48,.509,.455,{pat:'flat'});
  }
  for(const side of [-1,1]) {
    k.flat(0x8c737e,-1,.062,-2+side*3.05,14.5,.38,{pat:'slabs'});
    k.flat(0x8c737e,-1+side*7.05,.063,-2,.38,6.6,{pat:'slabs'});
  }
  k.flat(walk,8.2,.05,-3.4,4.2,9,{pat:'slabs'}).flat(walk,0,.045,-6.9,24,3.6,{pat:'slabs'}).flat(walk,-11,.047,-3.2,3,8,{pat:'slabs'});
  for(const [x,z,w,d] of [[17,-.6,3,.9],[-15,18.4,3,2.6],[-16.8,-.6,3,.9],[4,18.3,2.4,3],[15,17.7,3,2],[10.35,11.5,1.4,2],[13,-7,2.4,3.2]]) k.flat(walk,x,.044,z,w,d,{pat:'slabs'});
  // Fountain: basin, two bowls and a rim.
  const {x:fx,z:fz}=fountain;
  k.cyl(0x427f83,fx,0,fz,1.8,.16,{seg:32}).cyl(0x79b7b0,fx,.1,fz,1.62,.46,{seg:32,top:1.03}).cyl(0x58b1c0,fx,.5,fz,1.42,.08,{seg:32,pat:'water'});
  for(let i=0;i<20;i++) {
    const angle=i*Math.PI/10;
    k.box(i%2?0xffdaa5:0x84c7bd,fx+Math.cos(angle)*1.55,.52,fz+Math.sin(angle)*1.55,.23,.09,.39,{ry:-angle,bevel:.018});
  }
  k.cyl(0xe6dcc8,fx,.4,fz,.26,.9,{seg:16}).cyl(0xe6dcc8,fx,1.15,fz,.3,.22,{seg:24,top:2.7}).cyl(0x6fc3d0,fx,1.34,fz,.74,.05,{seg:24,pat:'water'}).cyl(0xe6dcc8,fx,1.3,fz,.12,.5,{seg:12}).ball(0xe6dcc8,fx,1.86,fz,.17);
  for(const [x,z] of [[-6.6,-4.4],[-6.6,.4],[4.9,-4.4]]) flowers(k,x,z,1.5,.9,x*3+z*7+90);
  for(const [x,z,ry] of [[-4.6,-4.6,0],[-.2,-4.6,0],[-5.6,.6,Math.PI],[5.2,-1.6,-Math.PI/2]] as const) bench(k,x,z,ry);
  for(const [x,z] of [[-3.4,-4.6],[5.5,.4],[-8.6,5.5],[21.4,5.6],[-28.2,0],[30,0]]) bin(k,x,z);
  // Social corner: two tables under parasols and a notice board.
  const so=activitySpots.social;
  parasol(k,so.x-1.1,so.z-.9,0x2f7f78);k.cyl(0xe9e2d4,so.x-1.1,.7,so.z-.9,.5,.06,{seg:18});
  k.block(0x6b5a4b,so.x+1.6,0,so.z-1.5,.12,1.7,.12).block(0x6b5a4b,so.x+2.8,0,so.z-1.5,.12,1.7,.12).box(0xf3ead6,so.x+2.2,1.25,so.z-1.5,1.3,.8,.08);
  for(const [a,b,c] of [[-.35,.12,0xe58a6a],[.1,.16,0x6fa7b8],[.35,-.14,0xe8c15e],[-.2,-.16,0x8fb37a]]) k.box(c,so.x+2.2+a,1.25+b,so.z-1.45,.26,.2,.02,{bevel:0});
  // Park.
  k.flat(0x7fab54,park.x,.03,park.z,park.w,park.d,{pat:'grass'}).flat(0xdcc59b,park.x,.05,park.z,1.7,park.d,{pat:'plain'}).flat(0xdcc59b,park.x,.052,park.z,park.w,1.5,{pat:'plain'});
  k.cyl(0xdcc59b,park.x,.02,park.z,2.1,.04,{seg:28}).cyl(0x9f9484,park.x,.03,park.z,1.1,.3,{seg:24,pat:'stone'});flowers(k,park.x,park.z,.9,.9,4);tree(k,park.x,park.z,1);
  for(const s of [-1,1]) flowers(k,park.x-3.6,park.z+s*3.3,3,.9,70+s);
  for(const [x,z,ry] of [[-6.2,9.6,0],[-.6,14.2,Math.PI],[-5.6,14.2,Math.PI]] as const) bench(k,x,z,ry);
  // The bench of the rest spot faces the park path.
  bench(k,activitySpots.rest.x-.35,activitySpots.rest.z,Math.PI/2);
  hedge(k,park.x-3.5,park.z-4.5,4.6,'x');hedge(k,park.x+3.5,park.z-4.5,4.6,'x');hedge(k,park.x-3.5,park.z+4.5,4.6,'x');hedge(k,park.x+3.5,park.z+4.5,4.6,'x');
  hedge(k,park.x-6,park.z+2.7,3.2,'z');hedge(k,park.x+6,park.z+2.7,3.2,'z');
  // Sports corner: rubber floor, pull-up bars, dip bars.
  const sp=activitySpots.sport;
  k.cyl(0xc4684a,sp.x,.02,sp.z,1.7,.05,{seg:28}).cyl(0xd98462,sp.x,.03,sp.z,1.3,.05,{seg:28});
  for(const s of [-1,1]) k.cyl(0x2f5f7c,sp.x+s*.9,0,sp.z-1.1,.07,2.5,{seg:8});k.cyl(0xd8dde0,sp.x,1.46,sp.z-1.1,.045,1.9,{rz:-Math.PI/2,seg:8});
  for(const s of [-.3,.3]) {k.box(0xe8b13a,sp.x+1.7,.95,sp.z+.2+s,1,.07,.07);for(const e of [-.45,.45]) k.box(0x2f5f7c,sp.x+1.7+e,.47,sp.z+.2+s,.07,.94,.07);}
  // Playground: swing, slide, seesaw.
  k.flat(0xe6cf9a,-6.4,.035,16.2,3.4,1.6,{pat:'plain'});
  // Depot and staging of the construction job.
  const {depot,staging}=constructionPoints;
  k.block(0x8d6a45,depot.x+.15,0,depot.z-1.7,.9,.14,1.5,{pat:'planks'});crate(k,depot.x+.15,.14,depot.z-2.05);crate(k,depot.x+.12,.14,depot.z-1.45);crate(k,depot.x+.15,.56,depot.z-1.75);
  k.flat(0xe8b13a,staging.x,.06,staging.z,1.9,1.6,{pat:'flat'}).flat(0x5e5a56,staging.x,.065,staging.z,1.7,1.4,{pat:'asphalt'});
  // Garden strips, fences and private yards.
  hedge(k,-11.2,-15.2,7,'x');hedge(k,11,-16.4,8,'x');hedge(k,21.3,-4.2,6,'z');hedge(k,-21.5,-4,6,'z');
  fence(k,-34.6,19.5,8,'x');fence(k,-39.2,17,5,'z');fence(k,-34.6,14.2,8,'x');k.flat(0x67625c,-41,.04,10,2.4,4.2,{pat:'asphalt'}).flat(0x67625c,-46.2,.04,-29,2.6,5.4,{pat:'asphalt'});
  for(const [x,z] of [[-19.9,9.4],[-10.2,17.8],[-20,17.8],[-5,-8.4],[4.6,-8.4],[-18,-7.6],[18.4,-8]]) bush(k,x,z,Math.abs(Math.round(x*7+z*3)));
  for(const [x,z,color] of [[-14.5,-6.65,0x1ca389],[-7.5,-6.65,0xeeb54c],[2.25,-8.15,0xd9628f]]) {
    planter(k,x,z,.62);
    k.cyl(color,x,0,z,.33,.13,{seg:10});
  }
  // Phase 3 pilot: the city building set replaces procedural buildings (`?city=new`); name boards hang on the facade band.
  const swapped=newCity?covered(buildings):[], ids=new Set(swapped.map(b=>b.id));
  buildings.forEach(b=>{
    if(!ids.has(b.id)) return building(k,b);
    const sideways=b.face%2===1, d=sideways?b.w:b.d, sg=signOf(b.id), color=styleOf(b.id)?.sign??'#2f3b44';
    if(sg) k.at(b.x,0,b.z,[0,Math.PI/2,Math.PI,-Math.PI/2][b.face]!,()=>{k.sign(b.name,0,sg.z,d/2+sg.out+.01,sg.w,sg.h,color);});
  });
  trees.forEach(({x,z},i)=>tree(k,x,z,i));
  lamps.forEach(([x,z,ry])=>lamp(k,x,z,ry));
  jobBoard(k,-2.4,-4,0);
  // Street cats lounge at the foot of every third lantern.
  lamps.forEach(([x,z,ry],i)=>{if(i%3===1) cat(k,x+Math.sin(ry+1)*.55,z+Math.cos(ry+1)*.55,ry+i,i);});
  // The metro stop of Çınar; bus stops stand on the avenues.
  busStop(k,4,19.4,Math.PI,'M · Çınar');busStop(k,-9,-18.4,0,'Okul Durağı');busStop(k,33,20.4,Math.PI,'Kamu Yönetimi');busStop(k,-34,-24.6,Math.PI,'Hastane');
  // Traffic lights are drawn and run by the traffic module.
  roadSign(k,10.4,5.2,Math.PI/2,'stop');roadSign(k,-9.4,5.3,0,'walk');roadSign(k,13.8,5.3,0,'walk');roadSign(k,30.4,-12,Math.PI/2,'park');roadSign(k,5.8,18.4,0,'walk');
  for(const [x,z] of [[-21.6,5.4],[21.4,5.4],[-29.2,-16],[29.9,8]]) hydrant(k,x,z);
  // Car parks with bays.
  for(const [x,z,w,d] of [[31.2,-14.8,3.6,2.4],[31.2,-3.3,3.6,2.4]]) {k.flat(0x67625c,x,.04,z,w,d,{pat:'asphalt'});for(const s of [-1,1]) k.flat(0xf1e6c8,x,.05,z+s*(d/2-.1),w,.09,{pat:'flat'});}
  k.flat(0x67625c,23.9,.04,34.4,2.1,9,{pat:'asphalt'});k.flat(0x67625c,38,.04,26.2,16,3.4,{pat:'asphalt'});
  parkedCars.forEach(c=>k.at(c.x,.06,c.z,c.ry,()=>car(k,c.color,c.kind)));
  for(const g of garages) {
    for(const b of g.bays) {k.flat(0x67625c,b.x,.052,b.z,5.2,2.5,{pat:'asphalt'});for(const s of [-1,1]) k.flat(0xf1e6c8,b.x+s*2.5,.056,b.z,.09,2.4,{pat:'flat'});}
    k.flat(walk,g.stand.x,.05,(g.stand.z+g.sign.z)/2,1.4,Math.abs(g.sign.z-g.stand.z)+1,{pat:'slabs'});
    k.cyl(0x33463f,g.sign.x,0,g.sign.z,.07,2.3,{seg:8}).block(0x2a5fa8,g.sign.x,0,g.sign.z-.3,.6,1.1,.4,{bevel:.06}).box(0xdfeef5,g.sign.x,.85,g.sign.z-.51,.4,.28,.03,{pat:'screen'});
    for(const ry of [0,Math.PI]) k.at(g.sign.x,0,g.sign.z,ry,()=>{k.sign('P · '+g.name,0,2.2,.09,2.5,.42,'#2a5fa8');});
  }
  // Lake park.
  k.flat(0x7fab54,-11,.02,33,22,14,{pat:'grass'});
  const shore=dice(44);
  for(let i=0;i<40;i++) {const a=i/40*Math.PI*2;k.ball([0x9c968a,0xb0a99b,0x8a867d][i%3],lake.x+Math.cos(a)*(lake.w/2-.1),.04,lake.z+Math.sin(a)*(lake.d/2-.1),.34+shore()*.3,.2+shore()*.2,.34+shore()*.2);}
  k.add(new T.CircleGeometry(1,40).rotateX(-Math.PI/2),0xd9c79a,lake.x,.045,lake.z,lake.w/2+.7,1,lake.d/2+.7);
  k.add(new T.CircleGeometry(1,40).rotateX(-Math.PI/2),0x4aa3b5,lake.x,.06,lake.z,lake.w/2-.05,1,lake.d/2-.05,{pat:'water'});
  for(let i=0;i<10;i++) k.cyl(0x5f9c53,lake.x-5+shore()*10,.06,lake.z-2+shore()*4,.22+shore()*.16,.03,{seg:10});
  for(let i=0;i<26;i++) {const a=shore()*6.28;k.cyl(0x6d8c48,lake.x+Math.cos(a)*(lake.w/2-.5),0,lake.z+Math.sin(a)*(lake.d/2-.4),.03,.7+shore()*.5,{seg:5,pat:'leaves'});}
  k.block(0x9a6a3f,lake.x+3,.16,lake.z-lake.d/2+.6,1.6,.12,3,{pat:'planks'});for(const s of [-.7,.7]) for(const t of [-.8,1.8]) k.block(0x6f4b2d,lake.x+3+s,0,lake.z-lake.d/2+.6+t,.14,.7,.14);
  for(const [x,z,ry] of [[-18,28.4,0],[-8,28,0],[-3,38.6,Math.PI],[-17,38.9,Math.PI]] as const) bench(k,x,z,ry);
  k.flat(0xdcc59b,-9.8,.05,27.2,26,1.4,{pat:'plain'}).flat(0xdcc59b,-9.8,.05,38.9,24,1.4,{pat:'plain'}).flat(0xdcc59b,1.4,.054,33,1.4,12.6,{pat:'plain'}).flat(0xdcc59b,-20.6,.054,33,1.4,12.6,{pat:'plain'});
  // Pavilion by the lake.
  k.cyl(0xd8cbb3,5.4,0,33.6,1.9,.2,{seg:8,pat:'slabs'});for(let i=0;i<8;i++) {const a=i*Math.PI/4+.39;k.cyl(0xf6efe0,5.4+Math.cos(a)*1.6,.2,33.6+Math.sin(a)*1.6,.08,2.2,{seg:8});}
  k.cyl(0x9c4c3b,5.4,2.4,33.6,2.2,1.2,{top:.02,seg:8,pat:'tiles'}).ball(0xd2ac62,5.4,3.65,33.6,.14);
  // Farm.
  for(const [i,f] of fields.entries()) {
    k.block(0x6b4a30,f.x,-.02,f.z,f.w,.1,f.d,{pat:'soil'});
    const roll=dice(i*9+2);
    for(let r=0;r<6;r++) for(let c=0;c<11;c++) {
      const x=f.x-f.w/2+.5+c*.6,z=f.z-f.d/2+.5+r*.86;
      if(i) {k.ball(0x6f9a4b,x,.2,z,.22,.2,.22,{pat:'leaves'});if(roll()>.5) k.ball(0xd9702f,x+.1,.18,z+.12,.11);}
      else k.cyl(0xd9b34a,x,0,z,.05,.75+roll()*.2,{seg:5,pat:'leaves'}).ball(0xe6c35c,x,.85,z,.09,.18,.09,{pat:'leaves'});
    }
  }
  fence(k,-41,26.6,16,'x',0xb08a5c);fence(k,-33.2,33.5,13.6,'z',0xb08a5c);
  for(const [x,z] of [[-40.8,33],[-41.8,34.2],[-42,33]]) k.cyl(0xd9bb62,x,.4,z,.5,1,{rx:Math.PI/2,seg:14,pat:'planks'});
  // Factory yard.
  for(let i=0;i<6;i++) crate(k,28.9+(i%2)*.8,Math.floor(i/4)*.6,36+Math.floor(i/2)%2,1.4);
  k.cyl(0x9fb0b8,47.4,0,29.5,1,3.2,{seg:18,pat:'metal'}).ball(0x9fb0b8,47.4,3.2,29.5,1,.5,1);
  // Scattered planting, never on paths people use.
  const roll=dice(7);
  const taken=[...doorsOf('district').map(d=>d.at),starterLodging,...courierDestinations.map(c=>c.point),...garages.flatMap(g=>[g.stand,g.sign,...g.bays])];
  for(let i=0;i<170;i++) {
    const x=(roll()-.5)*96,z=(roll()-.5)*80;
    if(reservesMunicipalGround('district',x,z)||Math.abs(x)<23&&Math.abs(z)<18||buildings.some(b=>Math.abs(x-b.x)<b.w/2+1&&Math.abs(z-b.z)<b.d/2+1)||roads.some(r=>r.along==='x'?Math.abs(z-r.z)<r.width/2+2.2:Math.abs(x-r.x)<r.width/2+2.2)
      ||taken.some(p=>Math.hypot(p.x-x,p.z-z)<2)||Math.abs(x-lake.x)<12&&Math.abs(z-lake.z)<6.5) continue;
    bush(k,x,z,i,.7+roll()*.5);
  }
  // Wooded hills close the horizon.
  for(let i=0;i<110;i++) {
    const side=i%4,t=roll()*2-1,out=.4+roll()*1.2;
    const x=side<2?t*ex:(side===2?-1:1)*(districtEdge.x+out),z=side<2?(side?1:-1)*(districtEdge.z+out):t*ez;
    if(roads.some(r=>r.along==='x'?Math.abs(z-r.z)<3.5:Math.abs(x-r.x)<3.5&&r.x!==8)||openingsOf('district').some(o=>{const along=o.side%2?z:x;return along>o.from-2&&along<o.to+2;})) continue;
    tree(k,x,z,i+300);
  }
  for(const gate of gatesOf('district')) {
    const across=gate.side%2===0,x=across?gate.at.x:Math.sign(gate.at.x)*49,z=across?Math.sign(gate.at.z)*41:gate.at.z;
    if(setReady) k.model('cx_gantry',x,z,across?0:Math.PI/2);
    else {for(const s of [-1,1]) k.cyl(0x46525a,x+(across?s*3.2:0),0,z+(across?0:s*3.2),.12,4.6,{seg:8});k.box(0x46525a,x,4.5,z,across?6.6:.2,.2,across?.2:6.6);}
    k.at(x,4,z,[Math.PI,-Math.PI/2,0,Math.PI/2][gate.side],()=>{k.box(0x1f5f4c,0,0,0,5,.95,.14).sign(specOf[gate.to].name,0,0,.09,4.8,.8,'#1f5f4c');});
  }
  // Photo-scanned street furniture (CC0, Poly Haven) on top of the drawn street.
  for(const [x,z,ry] of [[-12,34,0],[-7,34,Math.PI/2],[2,30.4,0]] as const) k.model('picnic',x,z,ry);
  for(const [x,z] of [[-28.6,-.4],[30.4,-.5],[21.9,6.1]]) k.model('bag',x,z,x);
  for(const [x,z,ry] of [[staging.x+1.4,staging.z+1,0],[staging.x-1.4,staging.z+1,0],[staging.x,staging.z-1.3,Math.PI/2]] as const) k.model('barrier',x,z,ry);
  for(const [x,z,ry] of [[depot.x+1.1,depot.z-1.2,.3],[depot.x+1.2,depot.z-.6,-.2],[29.8,38.4,.5],[30.4,38,1.1]] as const) k.model('box',x,z,ry);
  for(const [x,z,ry] of [[-12.4,-7.6,0],[16.4,-7.6,0],[33.4,-12.6,Math.PI/2],[-25.2,12.4,Math.PI/2]] as const) k.model('utility',x,z,ry);
  for(const r of roads) for(let t=-40;t<=40;t+=16) k.model('manhole',r.along==='x'?t+3:r.x+.9,r.along==='x'?r.z+.9:t+3,0,.035);
  k.model('covered',31.2,-3.3,Math.PI/2);
  for(const [x,z,ry] of [[-19,36.5,0],[-1.5,29,.6]] as const) k.model('shrubs',x,z,ry);
  const group=k.build();
  const shade=bakeShade([...buildings.map(b=>({...b,soft:2.6})),...trees.map(t=>({...t,w:.9,d:.9,soft:1.6})),...parkedCars.map(c=>({x:c.x,z:c.z,w:c.ry?1.4:3,d:c.ry?3:1.4,soft:.8})),{...fountain,soft:1},...lamps.map(([x,z])=>({x,z,w:.25,d:.25,soft:.5}))],112,96);
  group.add(glowPools(lamps));
  if(swapped.length) void placeBuildings(group,swapped);
  return {group,shade};
}
/** Warm pools of light under the street lamps; they fade in with the night. */
export function glowPools(lamps:[number,number,number][]) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d')!,fill=ctx.createRadialGradient(32,32,2,32,32,32);
  fill.addColorStop(0,'rgba(255,180,80,.8)');fill.addColorStop(.5,'rgba(255,180,90,.22)');fill.addColorStop(1,'rgba(255,170,80,0)');
  ctx.fillStyle=fill;ctx.fillRect(0,0,64,64);
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(6.4,6.4).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2}),lamps.length);
  lamps.forEach(([x,z,ry],i)=>mesh.setMatrixAt(i,new T.Matrix4().setPosition(x,.12,z)));
  // Dark by day: the scene raises the opacity as night falls.
  mesh.name='glow';mesh.renderOrder=2;mesh.material.opacity=0;mesh.visible=false;
  return mesh;
}
