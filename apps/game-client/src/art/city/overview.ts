import * as T from 'three';
import {buildingKinds,buildings,fields,hood,zoneIds,hoodEdge,lake,offsetOf,openingsOf,park,plotEdge,roads as districtRoads,seaStart,specOf,trees as districtTrees} from '@life/world-system';
import type {HoodZone} from '@life/shared';

/** The whole city in simple shapes: what lies beyond the border, and everything when the camera is far out. */
const lawn:Record<string,number>={grass:0x86ad5a,dry:0xb3a271,sand:0xd9c894,paving:0xa9b184};
const walls=[0xe2cfae,0xd9b48f,0xcfd6da,0xc98f6f,0xb9c4c8,0xe8e0d0], roofs=[0xa9563f,0x8c4a3a,0x6f7b84,0x9a6b4a];
const special:Record<string,[color:number,high:number]>={park:[0x79a94f,.06],square:[0xd9c7a9,.06],parking:[0x586167,.06],lake:[0x4fa6c0,.08],reservoir:[0x4fa6c0,.08],field:[0xa9853f,.08],vineyard:[0x7d8a45,.5],runway:[0x4d565c,.07],apron:[0x8f989c,.06],sand:[0xe8d5a0,.06],promenade:[0xd9c7a9,.06],rails:[0x80766a,.1],platform:[0xc9c0b0,.4]};
type Box=[x:number,y:number,z:number,w:number,h:number,d:number,color:number];

function shapes(id:HoodZone) {
  const own=id==='district', h=own?undefined:hood(id), boxes:Box[]=[], {x:px,z:pz}=plotEdge;
  const ground=lawn[h?.ground??'grass'], south=h?.sea?seaStart:pz;
  boxes.push([0,-.3,(south-pz)/2,px*2,.3,south+pz,ground]);
  if(h?.sea) boxes.push([0,-.45,(seaStart+pz)/2,px*2,.2,pz-seaStart,0x3f9fb3]);
  for(const r of h?.roads??districtRoads) boxes.push(r.along==='x'?[r.x,0,r.z,r.length,.06,r.width,0x596168]:[r.x,0,r.z,r.width,.06,r.length,0x596168]);
  for(const o of openingsOf(id)) boxes.push(opening(o,own?{x:50,z:42}:hoodEdge));
  if(own) {
    boxes.push([lake.x,0,lake.z,lake.w,.08,lake.d,0x4fa6c0],[park.x,0,park.z,park.w,.06,park.d,0x79a94f]);
    for(const f of fields) boxes.push([f.x,0,f.z,f.w,.08,f.d,0xa9853f]);
    buildings.forEach((b,i)=>boxes.push([b.x,0,b.z,b.w,b.h,b.d,walls[i%walls.length]],[b.x,b.h,b.z,b.w+.4,.6,b.d+.4,roofs[i%roofs.length]]));
  } else for(const i of h!.items) {
    const flat=special[i.kind];
    if(flat) boxes.push([i.x,0,i.z,i.w,flat[1],i.d,flat[0]]);
    else if(buildingKinds[i.kind]) {
      const glass=['tower','twin','spire','office','lab'].includes(i.kind);
      boxes.push([i.x,0,i.z,i.w,i.h,i.d,glass?[0x6f94ad,0x587a96,0x88a6b5][i.seed%3]:walls[i.seed%walls.length]],[i.x,i.h,i.z,i.w+.3,.5,i.d+.3,glass?0x46535c:roofs[i.seed%roofs.length]]);
    } else if(!['sunbed','baggage'].includes(i.kind)) boxes.push([i.x,0,i.z,i.w,Math.max(.4,i.h),i.d,0xa9b0b2]);
  }
  return {boxes,trees:own?districtTrees:h!.trees};
}
function opening(o:{side:number;from:number;to:number},edge:{x:number;z:number}):Box {
  const {x:px,z:pz}=plotEdge, across=o.side%2===0, sign=o.side<2?1:-1, inner=across?edge.z:edge.x, outer=across?pz:px, mid=(inner+outer)/2*sign, w=o.to-o.from;
  return across?[(o.from+o.to)/2,0,mid,w,.055,outer-inner,0x596168]:[mid,0,(o.from+o.to)/2,outer-inner,.055,w,0x596168];
}
const unit=new T.BoxGeometry(1,1,1).translate(0,.5,0), cone=new T.ConeGeometry(1,2.6,5).translate(0,1.7,0);
const puff=new T.IcosahedronGeometry(1,2);

export function overview() {
  const group=new T.Group(), color=new T.Color(), matrix=new T.Matrix4();
  const solid=new T.MeshLambertMaterial(), leaf=new T.MeshLambertMaterial({color:0x4f7f45});
  const cloudStuff=new T.MeshLambertMaterial({color:0xffffff,emissive:0x8fa0ab,emissiveIntensity:.35,transparent:true,opacity:.93,depthWrite:false});
  const lines:Record<'here'|'open'|'locked',T.MeshBasicMaterial>={here:new T.MeshBasicMaterial({color:0xf0642f}),open:new T.MeshBasicMaterial({color:0xe9febb}),locked:new T.MeshBasicMaterial({color:0x53636d})};
  // Borders stay readable through the clouds.
  for(const m of Object.values(lines)) {m.depthTest=false;m.transparent=true;}
  const sea=new T.Mesh(new T.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x6f9a6a}));
  sea.position.y=-1.4;group.add(sea);
  const shore=new T.Mesh(new T.PlaneGeometry(4000,1000).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0x3f9fb3}));
  shore.position.set(0,-1.3,4*plotEdge.z*2+seaStart+500);group.add(shore);
  const parts=new Map<HoodZone,{town:T.Group;frame:T.Group;clouds:T.InstancedMesh;seeds:number[][]}>();
  for(const id of zoneIds) {
    const at=offsetOf(id), town=new T.Group(), frame=new T.Group(), {boxes,trees}=shapes(id);
    const mesh=new T.InstancedMesh(unit,solid,boxes.length);
    boxes.forEach(([x,y,z,w,h,d,c],i)=>{mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));mesh.setColorAt(i,color.setHex(c));});
    const woods=new T.InstancedMesh(cone,leaf,trees.length);
    trees.forEach((t,i)=>woods.setMatrixAt(i,matrix.makeScale(1.1,1+(i%5)*.12,1.1).setPosition(t.x,0,t.z)));
    town.add(mesh,woods);town.position.set(at.x,0,at.z);
    for(const [x,z,w,d] of [[0,-plotEdge.z,plotEdge.x*2,1.6],[0,plotEdge.z,plotEdge.x*2,1.6],[-plotEdge.x,0,1.6,plotEdge.z*2],[plotEdge.x,0,1.6,plotEdge.z*2]]) {const bar=new T.Mesh(unit,lines.locked);bar.scale.set(w,.9,d);bar.position.set(x,0,z);bar.renderOrder=8;frame.add(bar);}
    frame.position.copy(town.position);
    // Clouds lie over a closed neighbourhood like a lid with soft edges.
    const seeds:number[][]=[];
    let n=at.x*13+at.z*7+11;
    const roll=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    for(let a=0;a<7;a++) for(let b=0;b<6;b++) seeds.push([(a-3)*15+(roll()-.5)*7,(b-2.5)*14.5+(roll()-.5)*7,8+roll()*5,15+roll()*7,roll()*6.28,11+roll()*3]);
    const clouds=new T.InstancedMesh(puff,cloudStuff,seeds.length);
    clouds.frustumCulled=false;clouds.position.copy(town.position);
    group.add(town,frame,clouds);
    parts.set(id,{town,frame,clouds,seeds});
  }
  return {group,
    /** `far` is 0 in the streets and 1 when the whole city is in view. */
    tick(time:number,here:HoodZone,open:(id:HoodZone)=>boolean,far:number,detailed?:HoodZone) {
      const o=offsetOf(here), mine=specOf[here];
      cloudStuff.opacity=T.MathUtils.lerp(.28,.95,Math.min(1,far*3));
      group.position.set(-o.x,0,-o.z);
      for(const [id,part] of parts) {
        const own=id===here, free=own||open(id);
        const beside=Math.max(Math.abs(specOf[id].col-mine.col),Math.abs(specOf[id].row-mine.row))<=1||far>0;
        part.town.visible=!own&&beside&&!(id===detailed&&far<.5);
        part.frame.visible=far>.12;
        for(const bar of part.frame.children) bar.renderOrder=own?10:free?9:8;
        const line=own?lines.here:free?lines.open:lines.locked, wide=1+far*1.4;
        for(const bar of part.frame.children as T.Mesh[]) {bar.material=line;if(bar.scale.x<bar.scale.z) bar.scale.x=1.2*wide;else bar.scale.z=1.2*wide;bar.position.y=own?.4:.2;}
        part.clouds.visible=!free&&beside;
        if(part.clouds.visible) {
          part.seeds.forEach(([x,z,y,r,phase,flat],i)=>part.clouds.setMatrixAt(i,matrix.makeScale(r*.72+Math.sin(time*.3+phase)*.5,flat*.42,r*.6).setPosition(T.MathUtils.clamp(x+Math.sin(time*.12+phase)*2.4,-41,41),y*.8,T.MathUtils.clamp(z+Math.cos(time*.1+phase)*2,-34,34))));
          part.clouds.instanceMatrix.needsUpdate=true;
        }
      }
    },
    /** The neighbourhood under a point of the one map (given relative to `here`). */
    at(here:HoodZone,x:number,z:number):{hood:HoodZone;x:number;z:number}|undefined {
      const o=offsetOf(here), col=Math.round((x+o.x)/plotEdge.x/2), row=Math.round((z+o.z)/plotEdge.z/2);
      const id=zoneIds.find(item=>specOf[item].col===col&&specOf[item].row===row);
      return id&&{hood:id,x:x+o.x-offsetOf(id).x,z:z+o.z-offsetOf(id).z};
    },
    dispose() {group.traverse(node=>{if(node instanceof T.InstancedMesh) node.dispose();});for(const m of [solid,leaf,cloudStuff,...Object.values(lines)]) m.dispose();},
  };
}
