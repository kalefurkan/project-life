import * as T from 'three';
import surfacesUrl from './textures/surfaces.webp';
import {photoProps,type PhotoKind,type PhotoPlacement} from './photo-props';
/** Layers of surfaces.webp, built by .local/polyhaven/build-env.mjs. */
const surfaceLayers=12;

/**
 * The art kit. Every static object of a place is written into a few big vertex-coloured meshes that share
 * one material, so a whole street costs a handful of draw calls. Surface detail (bricks, roof tiles, slabs,
 * grass, glass…) is drawn by that material from world positions, so it stays sharp at every zoom level.
 */
export const pat = {
  plain:0, brick:1, tiles:2, planks:3, slabs:4, grass:5, asphalt:6, glass:7, lamp:8, water:9,
  stone:10, leaves:11, metal:12, sheet:13, soil:14, flat:15, check:16, parquet:17, carpet:18, screen:19, flag:20, paint:21, bark:22, pine:23, officeDark:24, officeWarm:25, officeCool:26,
} as const;
export type Pattern = keyof typeof pat;

/** Values shared by every material: advanced once per frame by the scene. */
export const world = {
  uTime:{value:0}, uNight:{value:0}, uFocus:{value:new T.Vector3()}, uToCamera:{value:new T.Vector3(0,1,0)},
  uReveal:{value:0}, uShade:{value:null as T.Texture|null}, uSurf:{value:null as T.DataArrayTexture|null}, uShadeSize:{value:new T.Vector2(1,1)}, uOutdoor:{value:1},
};

const vertexHead=`
attribute float aPat; varying float vPat; varying vec3 vWorld; varying vec3 vFlat; uniform float uTime;`;
const vertexBody=`
vPat=aPat;
vec4 spot=modelMatrix*vec4(transformed,1.0);
if(aPat>10.5&&aPat<11.5) {
  float sway=sin(uTime*1.3+spot.x*.6+spot.z*.45)*.03+sin(uTime*2.9+spot.x*1.7)*.012;
  float reach=clamp(spot.y*.35,0.0,1.0);
  transformed.x+=sway*reach; transformed.z+=sway*.6*reach; spot.x+=sway*reach; spot.z+=sway*.6*reach;
}
if(aPat>19.5&&aPat<20.5) { float wave=sin(uTime*3.2+spot.x*3.0+spot.y*1.4)*.06; transformed.z+=wave; spot.z+=wave; }
vWorld=spot.xyz;
vFlat=normalize(mat3(modelMatrix)*objectNormal);`;

const fragmentHead=`
varying float vPat; varying vec3 vWorld; varying vec3 vFlat;
uniform float uTime,uNight,uReveal,uOutdoor; uniform vec3 uFocus,uToCamera; uniform sampler2D uShade; uniform vec2 uShadeSize; uniform highp sampler2DArray uSurf;
float kRough,kGlow;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// Photo detail (CC0 Poly Haven surfaces) normalised to a mean of 0.5: doubled, it keeps the vertex colour's average.
vec3 photo(vec2 p,float layer,float size){return texture(uSurf,vec3(p/size,layer)).rgb*2.;}
float seam(float v,float w){float f=fwidth(v);float d=min(fract(v),1.-fract(v));return (1.-smoothstep(w,w+f*1.3,d))*(1.-smoothstep(.18,.5,f));}
vec3 surface(vec3 c) {
  vec3 n=abs(vFlat); vec2 p=n.y>.62?vWorld.xz:(n.x>n.z?vWorld.zy:vWorld.xy);
  int k=int(vPat+.5); kRough=.86; kGlow=0.;
  // Façades: photo plaster, a dirty foot and faint rain streaks running down from the top.
  bool facade=uOutdoor>.5&&n.y<.62&&vWorld.y>.45;
  if(facade&&(k==0||k==1||k==10)) {
    float streak=noise(vec2(p.x*2.7,vWorld.y*.12))*smoothstep(.55,.9,noise(vec2(p.x*.9,3.)));
    c*=1.-.12*streak; c*=mix(.84,1.,smoothstep(.45,1.6,vWorld.y));
  }
  if(k==0) c*=facade?max(vec3(0.),mix(vec3(1.),photo(p,7.,2.2)*photo(p*.37+.3,8.,2.6),1.5)):vec3(.965+.07*noise(p*2.3));
  else if(k==1) c*=photo(p,1.,1.6);
  else if(k==2) { c*=photo(vec2(p.x,vWorld.y+(n.y>.96?vWorld.z:0.)),2.,1.8); kRough=.8; } else if(k==3) {
    vec2 q=vec2(p.x*.8,p.y*5.2); c*=.87+.2*hash(vec2(floor(q.y),4.)); c*=.95+.09*noise(vec2(p.x*3.,p.y*26.));
    c*=1.-.38*seam(q.y,.035); kRough=.72;
  } else if(k==4) { c*=photo(p,3.,2.2); kRough=.9; }
  else if(k==5) {
    c*=photo(p,4.,5.)*(.88+.24*noise(p*.32)); c=mix(c,c*vec3(1.16,1.1,.72),smoothstep(.5,.8,noise(p*.17+7.))*.4); kRough=1.;
  } else if(k==6) { c*=photo(p,0.,3.)*(.96+.06*noise(p*.6)); kRough=.94; } else if(k==7 || k>=24) {
    vec2 q=p; float band=fract(dot(q,vec2(.23,.31))); vec3 day=c*mix(.75,1.5,smoothstep(.0,.9,fract(vWorld.y*.31+.2)));
    day+=.14*smoothstep(.42,.5,band)*(1.-smoothstep(.56,.64,band));
    float lit=step(.42,hash(floor(vWorld.xz*.55)+floor(vWorld.y*.55)*3.7));
    c=mix(day,vec3(.07,.1,.17),uNight*.8); kGlow=uNight*(k==7?lit*.9:k==24?0.:k==25?.72:.54)*uOutdoor; kRough=.16;
  } else if(k==8) { kGlow=mix(.25,1.15,uNight); kRough=.6; }
  else if(k==9) {
    float w=noise(p*1.6+vec2(uTime*.35,uTime*.22))*.6+noise(p*3.7-vec2(uTime*.4,uTime*.16))*.4;
    c*=.78+.42*w; c+=.2*smoothstep(.7,.78,w); kRough=.12;
  } else if(k==10) {
    if(n.y<.62) { // Dressed stone blocks on walls, with concrete grain.
      float row=floor(p.y*1.9); vec2 q=vec2(p.x*.95+mod(row,2.)*.5,p.y*1.9); c*=.9+.14*hash(floor(q)+5.);
      c*=photo(p,8.,1.6); c*=1.-.28*max(seam(q.x,.012),seam(q.y,.022));
    } else c*=photo(p,5.,2.);
  } else if(k==11) {
    float g=noise(vWorld.xy*5.+vWorld.z*4.)*.6+noise(vWorld.zy*9.)*.4; c*=.8+.32*g;
    vec3 nl=abs(vFlat); c*=nl.y>.6?photo(vWorld.xz,11.,1.4):photo(nl.x>nl.z?vWorld.zy:vWorld.xy,11.,1.4);
    c*=.82+.24*clamp(vFlat.y*.7+.4,0.,1.); kRough=1.;
  } else if(k==12) kRough=.38;
  else if(k==13) { float s=sin(p.x*18.); c*=.9+.13*s*(1.-smoothstep(.4,1.2,fwidth(p.x*18.))); kRough=.55; }
  else if(k==14) { float s=sin(p.x*4.2); c*=.84+.2*s; c*=.85+.3*noise(p*8.); kRough=1.; }
  else if(k==16) { c*=photo(p,6.,2.); kRough=.42; }
  else if(k==17) {
    vec2 q=p*1.6; float side=mod(floor(q.x)+floor(q.y),2.); float a=side<.5?q.x:q.y; c*=.86+.2*hash(floor(q)*3.+floor(a*4.));
    c*=1.-.2*seam(a*4.,.03); c*=1.-.15*max(seam(q.x,.01),seam(q.y,.01)); kRough=.55;
  } else if(k==18) { c*=.93+.12*noise(p*34.); kRough=1.; }
  // Car paint: satin, so roofs do not mirror the bright sky like the flat roofs around them.
  else if(k==21) { c*=.94+.06*(1.-vFlat.y); kRough=.42; }
  else if(k==22) { c*=photo(vec2(atan(vFlat.z,vFlat.x)*.25,vWorld.y),9.,1.2); kRough=.95; }
  else if(k==23) { c*=photo(vec2(atan(vFlat.z,vFlat.x)*.25,vWorld.y),10.,1.2); kRough=.95; }
  else if(k==19) { c*=.8+.25*step(.5,fract(p.y*9.))*step(.25,hash(vec2(floor(p.x*7.),floor(p.y*9.)))); kGlow=.75; kRough=.4; }
  return c;
}`;
// The wall-side shade, the ground contact shade and the drifting clouds stand in for ambient occlusion.
const fragmentColor=`
#include <color_fragment>
diffuseColor.rgb=surface(diffuseColor.rgb);
float grey=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=max(vec3(0.),mix(vec3(grey),diffuseColor.rgb,1.16));
if(uReveal>.5) {
  vec3 off=vWorld-uFocus; float along=dot(off,uToCamera);
  if(along>.9&&vWorld.y>.75) {
    float away=length(off-along*uToCamera);
    float keep=smoothstep(1.25*uReveal,2.5*uReveal,away);
    vec2 cell=mod(floor(gl_FragCoord.xy),4.); float threshold=fract(dot(cell,vec2(.5,.25))+floor(cell.y*.5)*.125+.06);
    if(keep<threshold) discard;
  }
}
if(kGlow<.01) {
  if(vFlat.y<.5) diffuseColor.rgb*=mix(.74,1.,smoothstep(-.05,1.25,vWorld.y));
  if(uOutdoor>.5) {
    if(vWorld.y<.3) { float s=texture2D(uShade,vWorld.xz/uShadeSize+.5).r; diffuseColor.rgb*=mix(.62,1.,s); }
    float cloud=noise(vWorld.xz*.045+uTime*.02); diffuseColor.rgb*=1.-.11*smoothstep(.45,.75,cloud);
  } else if(vWorld.y<.06) { vec2 edge=uShadeSize*.5-abs(vWorld.xz); diffuseColor.rgb*=mix(.7,1.,smoothstep(0.,1.1,min(edge.x,edge.y))); }
}`;

function dress(material:T.MeshStandardMaterial) {
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,world);
    shader.vertexShader=vertexHead+"\n"+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+vertexBody);
    shader.fragmentShader=fragmentHead+"\n"+shader.fragmentShader
      .replace('#include <color_fragment>',fragmentColor)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=kRough;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=(int(vPat+.5)==26?vec3(.55,.72,1.):(int(vPat+.5)==7||int(vPat+.5)==25)?vec3(1.,.58,.2)*.7:diffuseColor.rgb)*kGlow;');
  };
  material.customProgramCacheKey=()=>'life-kit';
  return material;
}
const blank=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);blank.needsUpdate=true;
world.uShade.value=blank;
// Until the photo surfaces arrive every layer is mid grey, which leaves colours as they are.
const flat=new T.DataArrayTexture(new Uint8Array(4*surfaceLayers).fill(128),1,1,surfaceLayers);flat.needsUpdate=true;
world.uSurf.value=flat;
// Outside a browser (unit tests) the surfaces stay flat.
if(typeof Image!=='undefined') {
  const image=new Image();image.src=surfacesUrl;
  image.decode().then(()=>{
    const size=image.width, canvas=document.createElement('canvas');canvas.width=size;canvas.height=size*surfaceLayers;
    const g=canvas.getContext('2d')!;g.drawImage(image,0,0);
    const data=new Uint8Array(g.getImageData(0,0,size,size*surfaceLayers).data.buffer);
    const t=new T.DataArrayTexture(data,size,size,surfaceLayers);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
    world.uSurf.value=t;flat.dispose();
  }).catch(()=>{});
}
export const solidMaterial=dress(new T.MeshStandardMaterial({vertexColors:true,roughness:.85,envMapIntensity:.55}));

// One rounded box: three vertices per corner, so the bevels shade smoothly without extra vertices.
const boxIndex:number[]=[], boxCorner:[number,number,number,number][]=[];
for(const x of [-1,1]) for(const y of [-1,1]) for(const z of [-1,1]) for(const axis of [0,1,2]) boxCorner.push([x,y,z,axis]);
{
  const at=(i:number)=>{const [x,y,z,a]=boxCorner[i];return new T.Vector3(a===0?x:x*.8,a===1?y:y*.8,a===2?z:z*.8);};
  const find=(x:number,y:number,z:number,a:number)=>boxCorner.findIndex(c=>c[0]===x&&c[1]===y&&c[2]===z&&c[3]===a);
  const push=(...ids:number[])=>{
    for(const [a,b,c] of ids.length===4?[[ids[0],ids[1],ids[2]],[ids[0],ids[2],ids[3]]]:[ids]) {
      const p=at(a),q=at(b),r=at(c), out=p.clone().add(q).add(r);
      const turn=q.clone().sub(p).cross(r.clone().sub(p)).dot(out)>0;
      boxIndex.push(...(turn?[a,b,c]:[a,c,b]));
    }
  };
  for(const a of [0,1,2]) for(const s of [-1,1]) {
    const c=([u,v]:number[])=>{const k=[0,0,0];k[a]=s;k[(a+1)%3]=u;k[(a+2)%3]=v;return find(k[0],k[1],k[2],a);};
    push(c([-1,-1]),c([1,-1]),c([1,1]),c([-1,1]));
  }
  for(const a of [0,1,2]) for(const u of [-1,1]) for(const v of [-1,1]) {
    const b=(a+1)%3,d=(a+2)%3;
    const c=(s:number,axis:number)=>{const k=[0,0,0];k[a]=s;k[b]=u;k[d]=v;return find(k[0],k[1],k[2],axis);};
    push(c(-1,b),c(1,b),c(1,d),c(-1,d));
  }
  for(const x of [-1,1]) for(const y of [-1,1]) for(const z of [-1,1]) push(find(x,y,z,0),find(x,y,z,1),find(x,y,z,2));
}

const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const spheres=[new T.IcosahedronGeometry(1,1),new T.IcosahedronGeometry(1,2)];
const cylinders=new Map<string,T.BufferGeometry>();
function cylinder(top:number,seg:number) {
  const key=`${top}:${seg}`;
  let geo=cylinders.get(key);
  if(!geo) cylinders.set(key,geo=new T.CylinderGeometry(top,1,1,seg));
  return geo;
}
const gable=new T.BufferGeometry();
{
  const a=[-1,0,1],b=[1,0,1],c=[0,1,1],d=[-1,0,-1],e=[1,0,-1],f=[0,1,-1];
  gable.setAttribute('position',new T.Float32BufferAttribute([a,b,c, e,d,f, b,e,f,b,f,c, d,a,c,d,c,f].flat(),3));
  gable.computeVertexNormals();
}

export type Opts={pat?:Pattern;ry?:number;rx?:number;rz?:number;bevel?:number;seg?:number;top?:number;fine?:boolean};
type Bucket={position:number[];normal:number[];color:number[];pattern:number[];index:number[]};

export class Kit {
  private buckets=new Map<string,Bucket>();
  private stack=[new T.Matrix4()];
  private photos:PhotoPlacement[]=[];
  private signs:{text:string;matrix:T.Matrix4;w:number;h:number;ground:string;ink:string}[]=[];
  private local=new T.Matrix4();private normalMatrix=new T.Matrix3();private euler=new T.Euler();private quat=new T.Quaternion();
  private v=new T.Vector3();private c=new T.Color();
  readonly cell:number;
  constructor(cell=22) {this.cell=cell;}

  /** Everything drawn inside `draw` is placed relative to this spot. */
  at(x:number,y:number,z:number,ry:number,draw:()=>void) {
    const m=new T.Matrix4().makeRotationY(ry).setPosition(x,y,z);
    this.stack.push(this.stack[this.stack.length-1].clone().multiply(m));draw();this.stack.pop();
    return this;
  }
  private place(x:number,y:number,z:number,w:number,h:number,d:number,o:Opts) {
    this.quat.setFromEuler(this.euler.set(o.rx??0,o.ry??0,o.rz??0,'YXZ'));
    this.local.compose(new T.Vector3(x,y,z),this.quat,new T.Vector3(w,h,d)).premultiply(this.stack[this.stack.length-1]);
    this.normalMatrix.getNormalMatrix(this.local);
    const e=this.local.elements;
    const key=Math.floor(e[12]/this.cell)+','+Math.floor(e[14]/this.cell);
    let bucket=this.buckets.get(key);
    if(!bucket) this.buckets.set(key,bucket={position:[],normal:[],color:[],pattern:[],index:[]});
    return bucket;
  }
  private vertex(bucket:Bucket,px:number,py:number,pz:number,nx:number,ny:number,nz:number,pattern:number) {
    this.v.set(px,py,pz).applyMatrix4(this.local);bucket.position.push(this.v.x,this.v.y,this.v.z);
    this.v.set(nx,ny,nz).applyMatrix3(this.normalMatrix).normalize();bucket.normal.push(this.v.x,this.v.y,this.v.z);
    bucket.color.push(this.c.r,this.c.g,this.c.b);bucket.pattern.push(pattern);
  }
  add(geo:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h:number,d:number,o:Opts={}) {
    const bucket=this.place(x,y,z,w,h,d,o), base=bucket.position.length/3, p=geo.attributes.position, n=geo.attributes.normal;
    this.c.setHex(color);
    for(let i=0;i<p.count;i++) this.vertex(bucket,p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),pat[o.pat??'plain']);
    if(geo.index) for(let i=0;i<geo.index.count;i++) bucket.index.push(base+geo.index.getX(i));
    else for(let i=0;i<p.count;i++) bucket.index.push(base+i);
    return this;
  }
  /** A box given by its centre and full size; edges are rounded unless it is too thin to notice. */
  box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,o:Opts={}) {
    const bucket=this.place(x,y,z,1,1,1,o), base=bucket.position.length/3;
    const bevel=Math.min(o.bevel??.03,Math.min(w,h,d)*.35);
    this.c.setHex(color);
    for(const [cx,cy,cz,a] of boxCorner) this.vertex(bucket,
      cx*(w/2-(a===0?0:bevel)),cy*(h/2-(a===1?0:bevel)),cz*(d/2-(a===2?0:bevel)),
      a===0?cx:0,a===1?cy:0,a===2?cz:0,pat[o.pat??'plain']);
    for(const i of boxIndex) bucket.index.push(base+i);
    return this;
  }
  /** A box standing on y. */
  block(color:number,x:number,y:number,z:number,w:number,h:number,d:number,o:Opts={}) {return this.box(color,x,y+h/2,z,w,h,d,o);}
  cyl(color:number,x:number,y:number,z:number,r:number,h:number,o:Opts={}) {
    return this.add(cylinder(o.top??1,o.seg??12),color,x,y+h/2,z,r,h,r,o);
  }
  ball(color:number,x:number,y:number,z:number,w:number,h=w,d=w,o:Opts={}) {return this.add(spheres[o.fine?1:0],color,x,y,z,w,h,d,o);}
  gable(color:number,x:number,y:number,z:number,w:number,h:number,d:number,o:Opts={}) {return this.add(gable,color,x,y,z,w/2,h,d/2,o);}
  /** Flat ground patch. */
  flat(color:number,x:number,y:number,z:number,w:number,d:number,o:Opts={}) {return this.add(plane,color,x,y,z,w,1,d,o);}
  sign(text:string,x:number,y:number,z:number,w:number,h:number,ground='#24303a',ink='#fff7e8',o:Opts={}) {
    this.place(x,y,z,1,1,1,o);
    this.signs.push({text,matrix:this.local.clone(),w,h,ground,ink});
    return this;
  }
  /** A photo-scanned piece of street furniture standing at this spot. */
  model(kind:PhotoKind,x:number,z:number,ry=0,y=0,scale:number|[number,number,number]=1,color?:number) {
    const [sx,sy,sz]=typeof scale==='number'?[scale,scale,scale]:scale;
    this.photos.push({kind,color,matrix:this.stack[this.stack.length-1].clone().multiply(new T.Matrix4().makeRotationY(ry).scale(new T.Vector3(sx,sy,sz)).setPosition(x,y,z))});
    return this;
  }
  build(castShadow=true) {
    const group=new T.Group();
    if(this.photos.length) {group.add(photoProps(this.photos,castShadow));this.photos=[];}
    for(const bucket of this.buckets.values()) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(bucket.position,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(bucket.normal,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(bucket.color,3));
      geo.setAttribute('aPat',new T.Float32BufferAttribute(bucket.pattern,1));
      geo.setIndex(bucket.index);
      geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,solidMaterial);
      mesh.castShadow=castShadow;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
      group.add(mesh);
    }
    if(this.signs.length) group.add(this.buildSigns());
    this.buckets.clear();this.signs=[];
    return group;
  }
  // All signs of a place share one texture atlas and one mesh.
  private buildSigns() {
    const rows=Math.ceil(this.signs.length/2), canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=rows*128;
    const ctx=canvas.getContext('2d')!;
    const position:number[]=[],uv:number[]=[],index:number[]=[], v=new T.Vector3();
    this.signs.forEach((sign,i)=>{
      const cx=(i%2)*512, cy=Math.floor(i/2)*128;
      const tall=Math.min(128,512*sign.h/sign.w), wide=Math.min(512,tall*sign.w/sign.h);
      ctx.fillStyle=sign.ground;ctx.fillRect(cx,cy,wide,tall);
      ctx.fillStyle=sign.ink;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font=`700 ${Math.round(tall*.56)}px "Plus Jakarta Sans Variable", system-ui, sans-serif`;
      ctx.fillText(sign.text,cx+wide/2,cy+tall*.53,wide*.9);
      const base=position.length/3;
      for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        v.set(sx*sign.w/2,sy*sign.h/2,0).applyMatrix4(sign.matrix);position.push(v.x,v.y,v.z);
        uv.push((cx+(sx+1)/2*wide)/1024,1-(cy+(1-(sy+1)/2)*tall)/canvas.height);
      }
      index.push(base,base+1,base+2,base,base+2,base+3);
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index);geo.computeVertexNormals();
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map}));mesh.name=signsName;
    return mesh;
  }
}
const signsName='kit-signs';
/** The sign board's material and its canvas belong to one build only; free them with the neighbourhood. */
export function freeSigns(group:T.Object3D) {
  group.traverse(node=>{if(node.name===signsName&&node instanceof T.Mesh) {const m=node.material as T.MeshBasicMaterial;m.map?.dispose();m.dispose();}});
}

/** Bakes a soft contact shadow map under everything that stands on the ground. */
export function bakeShade(rects:{x:number;z:number;w:number;d:number;soft?:number}[],width:number,depth:number) {
  const scale=8, canvas=document.createElement('canvas');
  canvas.width=width*scale;canvas.height=depth*scale;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.shadowColor='#000';ctx.fillStyle='#000';
  for(const r of rects) {
    ctx.shadowBlur=(r.soft??1.5)*scale;
    ctx.fillRect((r.x-r.w/2+width/2)*scale,(r.z-r.d/2+depth/2)*scale,r.w*scale,r.d*scale);
  }
  const map=new T.CanvasTexture(canvas);map.flipY=false;
  return map;
}
export const shadeOff=blank;
/** Deterministic randomness: the world looks the same for everyone. */
export function dice(seed:number) {return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
