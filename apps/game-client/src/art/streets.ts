import type {Kit} from './kit';

type Road={x:number;z:number;length:number;width:number;along:'x'|'z'};
/**
 * Phase 3 street set, drawn in code like the rest of the low-poly city: flat asphalt with darker gutters, a raised
 * kerb (0.15 m), a light kerb-side band on the pavement, slab pavement and dashed centre lines.
 * Widths and positions come from the world data unchanged, so traffic, NPC paths and collisions stay the same.
 */
export function streets(k:Kit,list:readonly Road[],o:{pavement:number;extend:(r:Road)=>number;segment?:number}) {
  const asphalt=0x56585b, gutter=0x494b4e, kerb=0xd9d2c4, band=0xece4d3, line=0xf3ecd8, seg=o.segment??16;
  const near=(r:Road,px:number,pz:number,extra:number)=>list.some(q=>q!==r&&(q.along==='x'?Math.abs(pz-q.z)<q.width/2+extra&&Math.abs(px-q.x)<q.length/2:Math.abs(px-q.x)<q.width/2+extra&&Math.abs(pz-q.z)<q.length/2));
  const joins=(r:Road,px:number,pz:number,s:number)=>list.some(q=>q!==r&&q.along!==r.along&&(r.along==='x'
    ?Math.abs(px-q.x)<q.width/2+1.6&&r.z+s*(r.width/2+.5)>=q.z-q.length/2-.1&&r.z+s*(r.width/2+.5)<=q.z+q.length/2+.1
    :Math.abs(pz-q.z)<q.width/2+1.6&&r.x+s*(r.width/2+.5)>=q.x-q.length/2-.1&&r.x+s*(r.width/2+.5)<=q.x+q.length/2+.1));
  for(const r of list) {
    const x=r.along==='x', length=r.length+o.extend(r), n=Math.ceil(length/seg);
    const at=(along:number,across:number,y:number,l:number,w:number)=>[r.x+(x?along:across),y,r.z+(x?across:along),x?l:w,x?w:l] as const;
    for(let i=0;i<n;i++) {
      const c=((i+.5)/n-.5)*length, l=length/n;
      for(const s of [-1,1]) {
        {const [px,y,pz,w,d]=at(c,s*(r.width/2+.75),x?.05:.052,l,1.5);k.flat(o.pavement,px,y,pz,w,d,{pat:'slabs'});}
        {const [px,y,pz,w,d]=at(c,s*(r.width/2+.32),x?.056:.058,l,.3);k.flat(band,px,y,pz,w,d,{pat:'plain'});}
        {const [px,y,pz,w,d]=at(c,s*(r.width/2-.22),x?.075:.077,l,.44);k.flat(gutter,px,y,pz,w,d,{pat:'plain'});}
      }
      const [px,y,pz,w,d]=at(c,0,x?.07:.072,l,r.width);k.flat(asphalt,px,y,pz,w,d,{pat:'plain'});
    }
    // Kerbs and centre dashes stop where another road crosses.
    for(let a=-length/2+1.2;a<length/2-1;a+=2.4) {
      const px=r.x+(x?a:0), pz=r.z+(x?0:a);
      if(!near(r,px,pz,1.6)) k.flat(line,px,.082,pz,x?1.2:.12,x?.12:1.2,{pat:'plain'});
      // A side street may join from one side only (a T junction): the kerb stays on the other side.
      for(const s of [-1,1]) if(!joins(r,px,pz,s)) k.box(kerb,px+(x?0:s*(r.width/2+.08)),.075,pz+(x?s*(r.width/2+.08):0),x?2.42:.2,.15,x?.2:2.42,{bevel:.025});
    }
  }
}
