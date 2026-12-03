import * as T from 'three';
import type {UniformRole,Gesture,Prop} from '@life/game-config';
import type {ActivityKind} from '@life/shared';
import {hairs,irises,skins} from './look';

/**
 * One skinned mesh per person: body, clothes, hair and shoes share a single geometry, so a character costs
 * one draw call. Limbs are continuous tubes whose rings blend between bones, and the face is painted.
 */
const names=['root','hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','legL','shinL','footL','legR','shinR','footR'] as const;
type Bone=typeof names[number];
const parents:Record<Bone,Bone|null>={root:null,hips:'root',spine:'hips',chest:'spine',neck:'chest',head:'neck',armL:'chest',foreL:'armL',handL:'foreL',armR:'chest',foreR:'armR',handR:'foreR',legL:'hips',shinL:'legL',footL:'shinL',legR:'hips',shinR:'legR',footR:'shinR'};
const joints:Record<Bone,[number,number,number]>={root:[0,0,0],hips:[0,.9,0],spine:[0,1.0,0],chest:[0,1.16,0],neck:[0,1.4,-.01],head:[0,1.46,0],
  armL:[.2,1.35,-.01],foreL:[.245,1.1,-.01],handL:[.27,.87,.01],armR:[-.2,1.35,-.01],foreR:[-.245,1.1,-.01],handR:[-.27,.87,.01],
  legL:[.095,.88,0],shinL:[.1,.49,.01],footL:[.1,.085,-.01],legR:[-.095,.88,0],shinR:[-.1,.49,.01],footR:[-.1,.085,-.01]};
const slot=Object.fromEntries(names.map((n,i)=>[n,i])) as Record<Bone,number>;
type Weight=[Bone,number][];

const torsoTop=1.45, torsoHeight=.6;
/** Height on the painted jacket, 0 at the collar and 1 at the hem. */
const torsoV=(y:number)=>(torsoTop-y)/torsoHeight;

class Body {
  position:number[]=[];normal:number[]=[];color:number[]=[];uv:number[]=[];index:number[]=[];bone:number[]=[];weight:number[]=[];
  private c=new T.Color();
  push(x:number,y:number,z:number,color:number,w:Weight,u=.004,v=.004) {
    this.position.push(x,y,z);this.c.setHex(color);this.color.push(this.c.r,this.c.g,this.c.b);this.uv.push(u,v);
    const four=[...w,['root',0],['root',0],['root',0]].slice(0,4) as Weight;
    for(const [b,n] of four) {this.bone.push(slot[b]);this.weight.push(n);}
    return this.position.length/3-1;
  }
  grid(rows:number[][],closed=true) {
    for(let r=0;r<rows.length-1;r++) {
      const a=rows[r],b=rows[r+1],n=a.length;
      for(let i=0;i<(closed?n:n-1);i++) {const j=(i+1)%n;this.index.push(a[i],b[i],a[j],a[j],b[i],b[j]);}
    }
  }
  /** A tube from bottom to top; every ring has its own size, offset, colour and bone weights. */
  tube(rings:{y:number;x?:number;z?:number;rx:number;rz:number;color:number;w:Weight;sq?:number}[],seg=14,painted=false) {
    const rows=rings.map(g=>Array.from({length:painted?seg+1:seg},(_,i)=>{
      const a=-i/seg*Math.PI*2,sq=g.sq??1,cos=Math.cos(a),sin=Math.sin(a);
      return this.push((g.x??0)+Math.sign(cos)*Math.abs(cos)**sq*g.rx,g.y,(g.z??0)+Math.sign(sin)*Math.abs(sin)**sq*g.rz,g.color,g.w,...(painted?[.5+.5*i/seg,1-torsoV(g.y)]:[]));
    }));
    this.grid([...rows].reverse(),!painted);
    if(painted) return;
    for(const [row,g,flip] of [[rows[0],rings[0],false],[rows[rows.length-1],rings[rings.length-1],true]] as const) {
      const c=this.push(g.x??0,g.y,g.z??0,g.color,g.w);
      for(let i=0;i<seg;i++) {const j=(i+1)%seg;this.index.push(...(flip?[row[j],c,row[i]]:[row[i],c,row[j]]));}
    }
  }
  add(geo:T.BufferGeometry,color:number,m:T.Matrix4,w:Weight) {
    const p=geo.attributes.position, base=this.position.length/3, v=new T.Vector3();
    for(let i=0;i<p.count;i++) {v.fromBufferAttribute(p,i).applyMatrix4(m);this.push(v.x,v.y,v.z,color,w);}
    for(let i=0;i<geo.index!.count;i++) this.index.push(base+geo.index!.getX(i));
  }
  ball(color:number,x:number,y:number,z:number,rx:number,ry:number,rz:number,w:Weight,turn:[number,number,number]=[0,0,0]) {
    this.add(Math.max(rx,ry,rz)<.055?bead:sphere,color,new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...turn)),new T.Vector3(rx,ry,rz)),w);
  }
  box(color:number,x:number,y:number,z:number,bw:number,bh:number,bd:number,w:Weight,turn:[number,number,number]=[0,0,0]) {
    this.add(cube,color,new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(...turn)),new T.Vector3(bw,bh,bd)),w);
  }
  geometry() {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.color,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.bone,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(this.weight,4));
    geo.setIndex(this.index);geo.computeVertexNormals();
    return geo;
  }
}
const sphere=new T.SphereGeometry(1,14,10), bead=new T.SphereGeometry(1,8,6), cube=new T.BoxGeometry(1,1,1);

const shade=(hex:number,k:number)=>new T.Color(hex).multiplyScalar(k).getHex();
const mix=(a:number,b:number,t:number)=>new T.Color(a).lerp(new T.Color(b),t).getHex();
const css=(hex:number,alpha=1)=>{const c=new T.Color(hex);return `rgba(${Math.round(c.clone().convertLinearToSRGB().r*255)},${Math.round(c.clone().convertLinearToSRGB().g*255)},${Math.round(c.clone().convertLinearToSRGB().b*255)},${alpha})`;};

const HR=.142, HY=1.615, HH=.178, HD=.158;
/** Paints the front of the head; the planar projection covers x and y of the skull. */
function paint(look:Record<string,string>,skin:number,hair:number,iris:number,outfit:Outfit) {
  const S=512, canvas=document.createElement('canvas');canvas.width=S*2;canvas.height=S;
  const g=canvas.getContext('2d')!;
  g.fillStyle=css(skin);g.fillRect(0,0,S,S);
  const px=(x:number)=>S/2+x/.36*S, py=(y:number)=>S/2-(y-HY)/.44*S;
  const soft=(x:number,y:number,r:number,color:string,squash=1)=>{
    g.save();g.translate(px(x),py(y));g.scale(1,squash);const f=g.createRadialGradient(0,0,0,0,0,r/.36*S);f.addColorStop(0,color);f.addColorStop(1,color.replace(/[\d.]+\)$/,'0)'));
    g.fillStyle=f;g.beginPath();g.arc(0,0,r/.36*S,0,7);g.fill();g.restore();
  };
  const female=look.faceModel!=='Erkek', bold=look.appearance==='Belirgin', dark=shade(skin,.55);
  for(const s of [-1,1]) {soft(s*.082,HY-.055,.045,female?'rgba(228,96,88,.2)':'rgba(205,90,70,.1)');soft(s*.058,HY+.018,.05,css(dark,.26),.62);}
  soft(0,HY-.095,.05,css(dark,.14),.4);soft(0,HY-.176,.08,css(dark,.12),.4);
  // Beard goes under the lips.
  const beard=look.beard;
  if(beard&&beard!=='Yok') {
    g.fillStyle=css(hair,beard==='Kirli sakal'?.34:.94);
    const jaw=(top:number)=>{g.beginPath();g.moveTo(px(-.18),py(HY+.0));g.bezierCurveTo(px(-.12),py(HY-.05),px(-.1),py(top),px(-.055),py(top));g.lineTo(px(.055),py(top));g.bezierCurveTo(px(.1),py(top),px(.12),py(HY-.05),px(.18),py(HY));g.lineTo(px(.18),py(HY-.22));g.lineTo(px(-.18),py(HY-.22));g.fill();};
    if(beard!=='Bıyık') jaw(HY-.082);
    g.beginPath();g.moveTo(px(0),py(HY-.07));g.quadraticCurveTo(px(.05),py(HY-.07),px(.062),py(HY-.1));g.quadraticCurveTo(px(.03),py(HY-.085),px(0),py(HY-.086));g.quadraticCurveTo(px(-.03),py(HY-.085),px(-.062),py(HY-.1));g.quadraticCurveTo(px(-.05),py(HY-.07),px(0),py(HY-.07));g.fill();
  }
  const lip=mix(skin,female?0xb8353f:0x9a4a40,female?.62:.42);
  g.fillStyle=css(lip);g.beginPath();g.moveTo(px(-.042),py(HY-.1));g.quadraticCurveTo(px(-.016),py(HY-.088),px(0),py(HY-.093));g.quadraticCurveTo(px(.016),py(HY-.088),px(.042),py(HY-.1));g.quadraticCurveTo(px(0),py(HY-(female?.126:.12)),px(-.042),py(HY-.1));g.fill();
  g.strokeStyle=css(shade(lip,.45),.8);g.lineWidth=3;g.beginPath();g.moveTo(px(-.049),py(HY-.094));g.quadraticCurveTo(px(0),py(HY-.112),px(.049),py(HY-.094));g.stroke();
  soft(0,HY-.114,.016,'rgba(255,255,255,.28)',.4);
  for(const s of [-1,1]) {
    const x=s*.058,y=HY+.012,w=female?.035:.033,h=female?.0235:.02;
    const eye=()=>{g.beginPath();g.moveTo(px(x-s*w*.95),py(y-.004));g.quadraticCurveTo(px(x-s*.002),py(y+h*1.5),px(x+s*w),py(y+.003));g.quadraticCurveTo(px(x),py(y-h*1.25),px(x-s*w*.95),py(y-.004));g.closePath();};
    g.save();eye();g.fillStyle='#faf6f0';g.fill();g.clip();
    const ir=.0186/.36*S, f=g.createRadialGradient(px(x),py(y),ir*.2,px(x),py(y+.0),ir);
    f.addColorStop(0,css(shade(iris,1.5)));f.addColorStop(.7,css(iris));f.addColorStop(1,css(shade(iris,.35)));
    g.fillStyle=f;g.beginPath();g.arc(px(x),py(y+.001),ir,0,7);g.fill();
    g.fillStyle='#120c0a';g.beginPath();g.arc(px(x),py(y+.001),ir*.48,0,7);g.fill();
    g.fillStyle='#fff';g.beginPath();g.arc(px(x+.005),py(y+.007),ir*.25,0,7);g.arc(px(x-.006),py(y-.006),ir*.11,0,7);g.fill();
    g.fillStyle='rgba(60,30,20,.28)';g.fillRect(px(x)-60,py(y+h*1.2),120,10);g.restore();
    g.strokeStyle='#241712';g.lineCap='round';g.lineWidth=female?7:5;g.beginPath();g.moveTo(px(x-s*w*.95),py(y-.003));g.quadraticCurveTo(px(x-s*.002),py(y+h*1.5),px(x+s*w),py(y+.003));if(female) g.lineTo(px(x+s*w*1.16),py(y+.011));g.stroke();
    g.strokeStyle=css(dark,.5);g.lineWidth=2.5;g.beginPath();g.moveTo(px(x-s*w*.8),py(y+.016));g.quadraticCurveTo(px(x),py(y+h*2.1),px(x+s*w),py(y+.016));g.stroke();
    g.strokeStyle=css(dark,.55);g.lineWidth=2;g.beginPath();g.moveTo(px(x-s*w*.7),py(y-.013));g.quadraticCurveTo(px(x),py(y-h*1.25),px(x+s*w*.9),py(y-.004));g.stroke();
    g.fillStyle=css(look.hair==='Tıraşlı'?shade(hair,.9):hair,.95);const bw=bold?.0125:.0082;
    g.beginPath();g.moveTo(px(x-s*.034),py(y+.037));g.quadraticCurveTo(px(x+s*.004),py(y+.05+(female?.004:0)),px(x+s*.042),py(y+.034));g.quadraticCurveTo(px(x+s*.004),py(y+.05-bw*1.5),px(x-s*.034),py(y+.037-bw));g.fill();
    g.fillStyle=css(dark,.6);g.beginPath();g.ellipse(px(s*.011),py(HY-.058),5,3.2,0,0,7);g.fill();
    g.strokeStyle=css(dark,.22);g.lineWidth=4;g.beginPath();g.moveTo(px(s*.016),py(HY+.025));g.quadraticCurveTo(px(s*.009),py(HY-.01),px(s*.021),py(HY-.045));g.stroke();
  }
  soft(0,HY-.035,.014,'rgba(255,255,255,.3)',1.6);
  g.fillStyle='#fff';g.fillRect(0,S-12,12,12);
  jacket(g,S,outfit);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
/** The jacket is painted too: a cylinder unwrapped with the front in the middle of its right half. */
function jacket(g:CanvasRenderingContext2D,S:number,{top,role}:Outfit) {
  const X=(x:number)=>S+S*(.75+Math.asin(T.MathUtils.clamp(x/.17,-1,1))/(Math.PI*2)), Y=(y:number)=>torsoV(y)*S;
  const dark=css(shade(top,.5)),soft=css(shade(top,.7)),light=css(mix(top,0xffffff,.22));
  g.save();g.beginPath();g.rect(S,0,S,S);g.clip();
  g.fillStyle=css(top);g.fillRect(S,0,S,S);
  const fall=g.createLinearGradient(0,Y(1.4),0,Y(.9));fall.addColorStop(0,'rgba(255,255,255,.07)');fall.addColorStop(.5,'rgba(0,0,0,0)');fall.addColorStop(1,'rgba(0,0,0,.13)');g.fillStyle=fall;g.fillRect(S,0,S,S);
  const shape=(fill:string,pts:[number,number][],stroke?:string)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(X(x),Y(y)):g.moveTo(X(x),Y(y)));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.stroke();}};
  const line=(color:string,width:number,pts:[number,number][],dash:number[]=[])=>{g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.lineJoin='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(X(x),Y(y)):g.moveTo(X(x),Y(y)));g.stroke();g.setLineDash([]);};
  const shirt='#f4f1ea';
  if(role==='office'||role==='pilot') {
    shape(shirt,[[-.06,1.45],[.06,1.45],[0,1.12]]);shape('#8f2f35',[[-.012,1.41],[.012,1.41],[.02,1.2],[0,1.16],[-.02,1.2]]);
    for(const q of [-1,1]) shape(light,[[q*.05,1.45],[q*.1,1.42],[q*.088,1.33],[q*.066,1.3],[0,1.1],[q*.02,1.25]],dark);
    line(dark,3,[[0,1.1],[0,.86]]);g.fillStyle=dark;for(const y of [1.07,1]) {g.beginPath();g.arc(X(.012),Y(y),4,0,7);g.fill();}
    line(soft,3,[[.06,1.25],[.1,1.255]]);for(const q of [-1,1]) line(soft,4,[[q*.06,1.0],[q*.125,1.0]]);
  } else if(role==='nurse') {
    shape('#e9d3c6',[[-.045,1.45],[.045,1.45],[0,1.31]]);line(soft,4,[[-.05,1.45],[0,1.3],[.05,1.45]]);line(soft,3,[[.05,1.19],[.05,1.255],[.105,1.255],[.105,1.19],[.05,1.19]]);
    g.fillStyle='#d23c3c';g.fillRect(X(.075)-3,Y(1.24),6,20);g.fillRect(X(.075)-10,Y(1.24)+7,20,6);
  } else {
    // Zipped jacket over a light shirt.
    shape(shirt,[[-.05,1.45],[.05,1.45],[.028,1.36],[0,1.325],[-.028,1.36]]);line('rgba(0,0,0,.16)',3,[[-.03,1.41],[0,1.395],[.03,1.41]]);
    for(const q of [-1,1]) {
      shape(light,[[q*.05,1.45],[q*.085,1.4],[q*.07,1.335],[q*.004,1.32]],soft);
      line(soft,3,[[q*.16,1.305],[q*.1,1.29],[q*.012,1.285]]);line(light,1.5,[[q*.16,1.3],[q*.1,1.285],[q*.012,1.28]],[5,4]);
      line(dark,5,[[q*.075,1.07],[q*.12,.985]]);line(light,1.5,[[q*.082,1.074],[q*.126,.99]],[4,4]);
    }
    line(dark,7,[[0,1.325],[0,.86]]);line('#d9c48f',2.5,[[0,1.32],[0,.86]],[3,3]);g.fillStyle='#e6d29a';g.fillRect(X(0)-3,Y(1.31),6,13);
    if(role!=='police') {shape(soft,[[-.115,1.25],[-.065,1.25],[-.065,1.2],[-.09,1.188],[-.115,1.2]],dark);line(light,2,[[-.113,1.24],[-.067,1.24]]);}
    if(role==='police') {shape('#d9b447',[[.06,1.265],[.085,1.275],[.11,1.265],[.105,1.23],[.085,1.215],[.065,1.23]],'#8a6a1d');line('#f3efe2',7,[[-.06,1.25],[-.115,1.25]]);}
    // Ribbed hem.
    g.fillStyle=soft;g.fillRect(S,Y(.925),S,S);g.strokeStyle='rgba(0,0,0,.16)';g.lineWidth=2;for(let x=S;x<S*2;x+=9) {g.beginPath();g.moveTo(x,Y(.922));g.lineTo(x,S);g.stroke();}
  }
  if(role==='worker') for(const y of [1.2,1.06]) {g.fillStyle='#f6f2c6';g.fillRect(S,Y(y),S,20);g.fillStyle='#c9cfd2';g.fillRect(S,Y(y)+6,S,8);}
  g.restore();
}
function head(b:Body,look:Record<string,string>) {
  const female=look.faceModel!=='Erkek', face=look.face??'Oval', w:Weight=[['head',1]];
  const wide=face==='Yuvarlak'?1.06:face==='Köşeli'?1.03:.98, taper=face==='Köşeli'?.04:face==='Yuvarlak'?.1:female?.2:.14;
  const U=32,V=24,rows:number[][]=[];
  for(let j=0;j<=V;j++) {
    const row:number[]=[];
    for(let i=0;i<U;i++) {
      const phi=j/V*Math.PI, th=-i/U*Math.PI*2; let x=Math.sin(phi)*Math.cos(th),y=Math.cos(phi),z=Math.sin(phi)*Math.sin(th);
      const jaw=T.MathUtils.smoothstep(-y,.05,1), front=T.MathUtils.smoothstep(z,.1,.9);
      x*=1-taper*jaw;x*=1+.07*Math.exp(-(((y+.62)/.3)**2));if(z<0) z*=1-.16*jaw;else z*=1-.05*jaw;
      const bump=(cx:number,cy:number,sx:number,sy:number)=>Math.exp(-(((x-cx)/sx)**2+((y-cy)/sy)**2));
      let dz=0;
      dz+=bump(0,-.26,.13,.15)*.26+bump(0,-.06,.09,.24)*.12;                     // nose tip and bridge
      dz-=(bump(.41,.07,.2,.14)+bump(-.41,.07,.2,.14))*.07;                       // eye sockets
      dz+=(bump(.42,.27,.28,.1)+bump(-.42,.27,.28,.1))*(female?.02:.05);          // brow
      dz+=(bump(.52,-.2,.2,.2)+bump(-.52,-.2,.2,.2))*.05;                         // cheeks
      dz+=bump(0,-.57,.22,.1)*.05+bump(0,-.86,.24,.16)*(female?.06:.12);          // lips and chin
      z+=dz*front;
      const X=x*HR*wide,Y=HY+y*HH,Z=z*HD+.012;
      row.push(b.push(X,Y,Z,0xffffff,w,.25+X/.72,.5+(Y-HY)/.44));
    }
    rows.push(row);
  }
  b.grid(rows);
}
/** A hair cap: for every direction around the head it reaches down to its own hairline. */
function hairCap(b:Body,color:number,line:(a:number)=>number,puff:number,strand:number,drop?:(a:number)=>number,wave=0) {
  const U=44,V=12,w:Weight=[['head',1]],light=shade(color,1.22),dark=shade(color,.82);
  const rows:number[][]=[];
  for(let j=0;j<=V;j++) {
    const row:number[]=[];
    for(let i=0;i<U;i++) {
      const a=i/U*Math.PI*2-Math.PI, end=line(a), t=j/V, phi=t*Math.acos(T.MathUtils.clamp(end,-1,1));
      const s=Math.sin(phi), ridge=1+strand*Math.sin(a*14+t*3)*s+strand*.6*Math.sin(a*29)*s;
      const r=(1+puff*(1-t**6*.75))*ridge;
      const X=Math.sin(a)*s*HR*r*1.03,Y=HY+Math.cos(phi)*HH*(1+puff*.9)*(1+.02*Math.sin(a*14)),Z=-Math.cos(a)*-1*s*HD*r*1.04+.0;
      const tone=Math.sin(a*14+t*3);
      row.push(b.push(X,Y,Z,tone>.45?light:tone<-.5?dark:color,w));
    }
    rows.push(row);
  }
  // Longer hair keeps falling from the hairline.
  if(drop) for(let j=1;j<=7;j++) {
    const row:number[]=[],t=j/7;
    for(let i=0;i<U;i++) {
      const a=i/U*Math.PI*2-Math.PI,len=drop(a),last=rows[V][i]*3;
      const x=b.position[last],y=b.position[last+1],z=b.position[last+2],flare=1+.1*Math.sin(t*2.6)-.12*t*t;
      const curl=wave*Math.sin(t*9+a*5)*t;
      const tone=Math.sin(a*14+t*2);
      row.push(b.push(x*flare+curl,y-len*t,z*(z<0?1-.1*t:1)-(len>.02?.012*t:0)+curl*.6,tone>.45?light:tone<-.5?dark:color,len>.2&&t>.55?[['head',.45],['chest',.55]]:w));
    }
    rows.push(row);
  }
  b.grid(rows);
  // Turn the rim inward so the cap has thickness.
  const rim=rows[rows.length-1].map(v=>{const o=v*3;return b.push(b.position[o]*.9,b.position[o+1]+.012,b.position[o+2]*.9,dark,w);});
  b.grid([rows[rows.length-1],rim]);
}
function hair(b:Body,style:string,color:number) {
  const w:Weight=[['head',1]],S=T.MathUtils.smoothstep,light=shade(color,1.15);
  // a=0 looks forward; 1 at the back of the head.
  const back=(a:number)=>(1-Math.cos(a))/2;
  const short=(front:number,side:number,nape:number)=>(a:number)=>{const q=back(a);return q<.5?T.MathUtils.lerp(front,side,S(q,.12,.5)):T.MathUtils.lerp(side,nape,S(q,.5,.95));};
  if(style==='Tıraşlı') return hairCap(b,color,short(.52,.05,-.35),.015,0);
  if(style==='Uzun') {hairCap(b,color,a=>short(.5,.1,-.2)(a)+.05*Math.sin(a+1),.15,.012,a=>.3*S(back(a),.3,.55));
    for(const s of [-1,1]) b.ball(color,s*.118,HY+.02,.075,.032,.1,.05,w,[.2,0,s*.2]);return;}
  if(style==='Dalgalı') return hairCap(b,color,a=>short(.48,-.02,-.4)(a)+.04*Math.sin(a*3),.22,.03,a=>.16*S(back(a),.28,.55),.02);
  if(style==='Kâkül') {hairCap(b,color,short(.27,-.05,-.45),.13,.014,a=>.1*S(back(a),.25,.5));return;}
  if(style==='Kıvırcık') {
    hairCap(b,color,short(.5,0,-.4),.12,.03);
    for(let i=0;i<70;i++) {const a=i*2.399,q=back(a),phi=.15+(i/70)*(1.1+.8*q),s=Math.sin(phi);b.ball(i%3?color:light,Math.sin(a)*s*HR*1.2,HY+Math.cos(phi)*HH*1.16,Math.cos(a)*s*HD*1.16-.008,.038,.036,.038,w);}
    return;
  }
  if(style==='Topuz') {hairCap(b,color,short(.5,.08,-.42),.06,.016);b.ball(color,0,HY+.15,-.13,.078,.072,.072,w);b.ball(light,0,HY+.185,-.135,.05,.03,.05,w);return;}
  if(style==='At kuyruğu') {
    hairCap(b,color,short(.5,.08,-.42),.06,.016);b.ball(0x2f7f78,0,HY+.09,-.168,.035,.035,.03,w);
    for(let i=0;i<7;i++) b.ball(i%2?color:light,Math.sin(i)*.008,HY+.07-i*.05,-.2-Math.sin(i*.5)*.035,.052-i*.004,.05,.045,i>3?[['head',.6],['chest',.4]]:w);
    return;
  }
  // Short: a fuller top that sweeps to one side.
  hairCap(b,color,a=>short(.5,.1,-.4)(a)+.05*Math.sin(a-.6)*(1-back(a)),.1,.016);
  b.ball(color,-.02,HY+.135,.03,.115,.06,.11,w,[-.15,0,-.12]);
}

/** Headwear, bags and small things; the headwear of a uniform replaces one's own. */
function gear(b:Body,look:Record<string,string>,{role,top}:Outfit,bust:number) {
  const w:Weight=[['head',1]], c:Weight=[['chest',1]], spine:Weight=[['chest',.7],['spine',.3]];
  const crown=(color:number,list:[number,number,number][],z=0)=>b.tube(list.map(([y,rx,rz])=>({y:HY+y,rx,rz,z,color,w})),18);
  const cap=(color:number,badge?:number)=>{crown(color,[[.07,.155,.172],[.13,.152,.168],[.18,.12,.13],[.205,.03,.04]]);b.ball(shade(color,.8),0,HY+.078,.19,.11,.012,.1,w,[.12,0,0]);if(badge) b.ball(badge,0,HY+.135,.165,.03,.026,.01,w);};
  const peaked=(band:number,top2:number)=>{crown(band,[[.07,.153,.17],[.12,.155,.172]]);crown(top2,[[.12,.158,.175],[.165,.19,.205],[.195,.12,.14],[.2,.02,.02]]);b.ball(0x15181b,0,HY+.075,.18,.12,.012,.075,w,[.25,0,0]);b.ball(0xd9b447,0,HY+.118,.178,.03,.026,.01,w);};
  const brim=(color:number,band:number,wide:number,high:number)=>{crown(color,[[.075,wide,wide],[.088,wide*.98,wide*.98],[.09,.16,.175]]);crown(band,[[.085,.158,.174],[.125,.157,.172]]);crown(color,[[.12,.155,.17],[high,.135,.15],[high+.02,.02,.03]]);};
  if(role==='pilot') peaked(0x1b2538,0x22324c);
  else if(role==='captain') peaked(0x1b2b45,0xf4f3ee);
  else if(role==='soldier') {cap(0x5b6a42);for(const s of [-1,1]) b.box(0x46523a,s*.1,1.17,.125,.075,.07,.04,spine);}
  else if(role==='guard') cap(0x22272d,0xd9b447);
  else if(role==='cap') cap(shade(top,.85));
  else if(role==='farmer') brim(0xd9b866,0x8a5a34,.29,.19);
  else if(role==='chef') {crown(0xf6f4ee,[[.07,.155,.172],[.17,.158,.174]]);for(let i=0;i<9;i++) {const a=i*.698;b.ball(0xf6f4ee,Math.cos(a)*.1,HY+.22,Math.sin(a)*.11,.085,.075,.085,w);}b.ball(0xf6f4ee,0,HY+.25,0,.12,.06,.12,w);}
  else if(role==='fire') {crown(0xc93a2f,[[.06,.21,.25],[.08,.165,.185],[.15,.155,.17],[.21,.09,.1],[.222,.02,.02]]);b.box(0xe8b13a,0,HY+.14,.168,.07,.08,.02,w);b.ball(0x9aa5aa,0,1.22,-.2,.06,.17,.06,c);b.ball(0x9aa5aa,.1,1.22,-.2,.05,.15,.05,c);}
  else if(!role||role==='nurse') {
    if(look.hat==='Bere') {crown(0x9c3f4a,[[.06,.16,.178],[.11,.162,.18],[.17,.14,.155],[.22,.07,.08],[.235,.01,.01]]);crown(0x7f2f3a,[[.058,.165,.183],[.1,.166,.184]]);b.ball(0xe9dcc4,0,HY+.25,0,.04,.04,.04,w);}
    if(look.hat==='Kasket') cap(0x2f5f7c);
    if(look.hat==='Hasır şapka') brim(0xe2c67e,0xb2453f,.3,.19);
    if(look.hat==='Fötr') brim(0x5a4a3c,0x2a2320,.235,.21);
  }
  const back=-.185;
  if(look.bag==='Sırt çantası') {b.box(0x3f7f78,0,1.17,back-.02,.3,.36,.15,spine);b.box(0x2f625c,0,1.08,back-.11,.22,.16,.06,spine);b.ball(0x3f7f78,0,1.34,back,.14,.06,.08,c);for(const s of [-1,1]) {b.box(0x2f625c,s*.11,1.25,.104+bust,.04,.26,.03,spine,[-.12,0,0]);b.box(0x2f625c,s*.11,1.385,-.03,.04,.02,.26,c,[-.1,0,0]);}}
  if(look.bag==='Omuz çantası') {b.box(0x8a5a34,.23,.93,.02,.09,.2,.26,[['hips',.8],['spine',.2]]);b.box(0x6b4526,.28,.97,.02,.02,.08,.27,[['hips',.8],['spine',.2]]);for(let i=0;i<40;i++) {const t=i/39;b.box(0x6b4526,-.12+t*.34,1.4-t*.42,.1+bust+Math.sin(t*3.14)*.055,.05,.05,.02,spine,[0,0,.85]);}}
  if(look.accessory==='Atkı') {b.tube([{y:1.385,rx:.105,rz:.098,z:-.005,color:0xc9533f,w:c},{y:1.42,rx:.115,rz:.108,z:-.003,color:0xc9533f,w:[['chest',.6],['neck',.4]]},{y:1.465,rx:.09,rz:.088,color:0xd9775f,w:[['neck',1]]}],18);b.box(0xc9533f,.045,1.28,.131+bust,.075,.24,.025,c,[-.1,0,0]);b.box(0xe9d6b8,.045,1.19,.143+bust,.077,.03,.027,c);}
  if(look.accessory==='Kulaklık') {for(let i=0;i<15;i++) {const a=i/14*Math.PI;b.ball(0x2a2f34,Math.cos(a)*.17,HY+.02+Math.sin(a)*.19,-.01,.016,.016,.016,w);}for(const s of [-1,1]) b.ball(0xe86a4a,s*.168,HY-.01,-.005,.03,.05,.05,w);}
  if(look.accessory==='Kolye') {for(let i=0;i<11;i++) {const a=(i/10-.5)*2.2;b.ball(0xd9b447,Math.sin(a)*.085,1.37-Math.cos(a)*.07,.085+Math.cos(a)*.05+bust,.008,.008,.008,c);}b.ball(0x3f8fae,0,1.285,.145+bust,.018,.024,.012,c);}
  if(look.accessory==='Papyon') {for(const s of [-1,1]) b.ball(0x9c2f3a,s*.035,1.39,.085+bust,.035,.026,.014,c);b.ball(0x7f2530,0,1.39,.092+bust,.013,.015,.014,c);}
}
export type Outfit={top:number;bottom?:number;shoes?:number;role?:UniformRole};
function build(look:Record<string,string>,outfit:Outfit,age=16) {
  const skin=skins[look.skin]??skins.Buğday, hairColor=age>=60?hairs.Kır:hairs[look.hairColor]??hairs.Kumral, iris=irises[look.eyes]??irises.Kahverengi;
  const b=new Body(), female=look.faceModel!=='Erkek', top=outfit.top, inner=0xf2efe8, trim=shade(top,.72), light=mix(top,0xffffff,.2);
  const pants=outfit.bottom??0x34465a, shoe=outfit.shoes??0xe4ddcf;
  const sh=female?.172:.198, waist=female?.122:.142, hip=female?.163:.15, bust=female?.012:0;
  const suit=outfit.role==='office'||outfit.role==='pilot';
  // Trunk: trousers up to the belt, then the jacket.
  b.tube([
    {y:.8,rx:.05,rz:.05,color:pants,w:[['hips',1]]},{y:.86,rx:hip,rz:.122,color:pants,w:[['hips',1]]},{y:.93,rx:hip*.98,rz:.12,color:pants,w:[['hips',.85],['spine',.15]]},
    {y:.97,rx:waist*1.1,rz:.108,color:pants,w:[['hips',.5],['spine',.5]]},
  ],16);
  b.tube([
    {y:.885,rx:hip*1.05,rz:.134,color:0xffffff,w:[['hips',1]]},{y:.915,rx:hip*1.06,rz:.136,color:0xffffff,w:[['hips',.9],['spine',.1]]},{y:.917,rx:hip*1.05,rz:.134,color:0xffffff,w:[['hips',.9],['spine',.1]]},
    {y:.99,rx:waist*1.14,rz:.122,color:0xffffff,w:[['hips',.35],['spine',.65]]},{y:1.06,rx:waist*1.12,rz:.12,color:0xffffff,w:[['spine',.75],['chest',.25]]},
    {y:1.16,rx:sh*.9,rz:.126+bust,z:bust*.6,color:0xffffff,w:[['spine',.35],['chest',.65]]},{y:1.24,rx:sh*.99,rz:.13+bust,z:bust,color:0xffffff,w:[['chest',1]],sq:.9},{y:1.31,rx:sh*1.02,rz:.118,color:0xffffff,w:[['chest',1]],sq:.9},
    {y:1.365,rx:sh*.9,rz:.096,z:-.008,color:0xffffff,w:[['chest',1]]},{y:1.4,rx:.115,rz:.078,z:-.012,color:0xffffff,w:[['chest',1]]},{y:1.425,rx:.075,rz:.068,z:-.012,color:0xffffff,w:[['chest',.8],['neck',.2]]},
  ],24,true);
  b.tube([{y:1.385,rx:.088,rz:.08,z:-.012,color:light,w:[['chest',1]]},{y:1.425,rx:.079,rz:.074,z:-.012,color:light,w:[['chest',.8],['neck',.2]]},{y:1.445,rx:.07,rz:.067,z:-.012,color:trim,w:[['chest',.5],['neck',.5]]}],18);
  b.tube([{y:1.36,rx:.062,rz:.06,z:-.012,color:skin,w:[['chest',.5],['neck',.5]]},{y:1.44,rx:.052,rz:.054,z:-.006,color:skin,w:[['neck',1]]},{y:1.53,rx:.056,rz:.06,color:shade(skin,.86),w:[['head',1]]}],12);
  if(outfit.role==='police'||outfit.role==='pilot'||outfit.role==='captain') for(const s of [-1,1]) b.box(0xd9b447,s*.15,1.388,0,.08,.014,.06,[['chest',1]],[0,0,-s*.35]);
  for(const s of [1,-1] as const) {
    const L=s>0?'L':'R', arm=`arm${L}` as Bone,fore=`fore${L}` as Bone,hand=`hand${L}` as Bone,leg=`leg${L}` as Bone,shin=`shin${L}` as Bone,foot=`foot${L}` as Bone;
    const ax=(y:number)=>s*((female?.19:.215)+(1.35-y)*.1);
    const k=female?.9:1.04;
    b.tube([
      {y:.9,x:ax(.9),rx:.043*k,rz:.045*k,color:trim,w:[[fore,1]]},{y:.925,x:ax(.925),rx:.046*k,rz:.047*k,color:trim,w:[[fore,1]]},{y:.927,x:ax(.927),rx:.046*k,rz:.048*k,color:top,w:[[fore,1]]},
      {y:1.02,x:ax(1.02),rx:.052*k,rz:.053*k,color:top,w:[[fore,.9],[arm,.1]]},{y:1.08,x:ax(1.08),rx:.053*k,rz:.055*k,color:top,w:[[fore,.6],[arm,.4]]},{y:1.12,x:ax(1.12),rx:.054*k,rz:.056*k,color:top,w:[[fore,.3],[arm,.7]]},
      {y:1.2,x:ax(1.2),rx:.058*k,rz:.06*k,color:top,w:[[arm,1]]},{y:1.29,x:ax(1.29),rx:.064*k,rz:.066*k,color:top,w:[[arm,.9],['chest',.1]]},{y:1.345,x:ax(1.345)-s*.012,rx:.066*k,rz:.07*k,color:top,w:[[arm,.65],['chest',.35]]},
      {y:1.365,x:ax(1.365)-s*.022,rx:.062*k,rz:.067*k,color:top,w:[[arm,.5],['chest',.5]]},{y:1.383,x:ax(1.383)-s*.038,rx:.053*k,rz:.06*k,color:top,w:[[arm,.35],['chest',.65]]},{y:1.397,x:ax(1.397)-s*.062,rx:.039,rz:.047,color:top,w:[[arm,.2],['chest',.8]]},{y:1.404,x:ax(1.404)-s*.085,rx:.02,rz:.03,color:top,w:[['chest',1]]},
    ],12);
    const hx=ax(.85);
    b.tube([{y:.87,x:hx,rx:.03,rz:.034,color:skin,w:[[hand,1]]},{y:.91,x:ax(.91),rx:.032,rz:.035,color:skin,w:[[fore,.6],[hand,.4]]}],10);
    b.ball(skin,hx,.838,.006,.024,.05,.042,[[hand,1]]);
    for(let i=0;i<4;i++) b.ball(skin,hx-s*.004,.785+(i===0||i===3?.008:0),.034-i*.02,.011,.034,.0115,[[hand,1]]);
    b.ball(skin,hx-s*.012,.835,.048,.0135,.034,.014,[[hand,1]],[-.5,0,0]);
    if(s>0) b.tube([{y:.895,x:ax(.895),rx:.047*k,rz:.049*k,color:0x2a2f34,w:[[fore,1]]},{y:.91,x:ax(.91),rx:.047*k,rz:.049*k,color:0x2a2f34,w:[[fore,1]]}],10);
    const lx=s*(female?.084:.088);
    b.tube([
      {y:.085,x:s*.098,rx:.062,rz:.07,z:-.005,color:shade(pants,.8),w:[[shin,1]]},{y:.12,x:s*.098,rx:.058,rz:.066,z:-.004,color:pants,w:[[shin,1]]},{y:.28,x:s*.098,rx:.064,rz:.072,z:-.012,color:pants,w:[[shin,1]]},
      {y:.42,x:s*.097,rx:.066,rz:.072,z:-.002,color:pants,w:[[shin,.85],[leg,.15]]},{y:.49,x:s*.096,rx:.068,rz:.074,z:.004,color:pants,w:[[shin,.5],[leg,.5]]},{y:.56,x:s*.095,rx:.073,rz:.078,color:pants,w:[[shin,.15],[leg,.85]]},
      {y:.7,x:lx*1.04,rx:.086,rz:.094,color:pants,w:[[leg,1]]},{y:.8,x:lx,rx:.092,rz:.106,color:pants,w:[[leg,.85],['hips',.15]]},{y:.88,x:lx*.95,rx:.086,rz:.11,color:pants,w:[[leg,.4],['hips',.6]]},{y:.93,x:lx*.8,rx:.06,rz:.09,color:pants,w:[['hips',1]]},
    ],14);
    const fx=s*.1,f:Weight=[[foot,1]];
    b.ball(0xffffff,fx,.022,.04,.054,.024,.13,f);b.ball(shoe,fx,.052,.075,.05,.04,.088,f);b.ball(shoe,fx,.075,-.015,.051,.06,.068,f);b.ball(shade(shoe,.8),fx,.075,-.062,.03,.04,.024,f);
    for(let i=0;i<3;i++) b.box(0xffffff,fx,.106-i*.01,.035+i*.026,.046,.007,.009,f,[.4,0,0]);
  }
  head(b,look);
  for(const s of [-1,1]) {b.ball(skin,s*HR*.97,HY-.01,-.005,.02,.04,.03,[['head',1]],[0,s*.35,s*.1]);b.ball(shade(skin,.75),s*(HR*.97+.012),HY-.008,.004,.008,.024,.016,[['head',1]]);if(female&&look.earring!=='') b.ball(0xd9b447,s*(HR+.004),HY-.054,.0,.008,.008,.008,[['head',1]]);}
  const beforeHair=b.position.length;
  hair(b,look.hair??'Kısa',hairColor);
  // Headwear presses the hair flat, so nothing sticks out through it.
  if(outfit.role&&['pilot','captain','soldier','guard','cap','farmer','chef','fire'].includes(outfit.role)||(!outfit.role||outfit.role==='nurse')&&look.hat&&look.hat!=='Yok') for(let i=beforeHair;i<b.position.length;i+=3) {
    const y=b.position[i+1]-HY;
    if(y<.05) continue;
    const limit=y>.16?.72:y>.12?.88:.97, reach=Math.hypot(b.position[i]/.15,b.position[i+2]/.166);
    if(reach>limit) {b.position[i]*=limit/reach;b.position[i+2]*=limit/reach;}
    b.position[i+1]=HY+Math.min(y,.172);
  }
  if(look.glasses&&look.glasses!=='Yok') {
    const frame=look.glasses==='Güneş'?0x15181b:0x2b2f34,w:Weight=[['head',1]];
    for(const s of [-1,1]) {
      for(let i=0;i<14;i++) {const a=i/14*6.283;b.ball(frame,s*.058+Math.cos(a)*.036,HY+.01+Math.sin(a)*.03,.163-Math.abs(s*.058+Math.cos(a)*.036)*.14,.006,.006,.006,w);}
      if(look.glasses==='Güneş') b.ball(frame,s*.058,HY+.01,.155,.035,.029,.006,w,[0,s*.15,0]);
      b.box(frame,s*.128,HY+.018,.08,.007,.009,.15,w,[0,-s*.16,0]);
    }
    b.box(frame,0,HY+.018,.17,.034,.008,.008,w);
  }
  const role=outfit.role;
  gear(b,look,outfit,bust);
  if(role==='worker') {b.tube([{y:HY+.07,rx:.185,rz:.2,color:0xf0b62f,w:[['head',1]]},{y:HY+.085,rx:.16,rz:.175,color:0xf0b62f,w:[['head',1]]},{y:HY+.15,rx:.15,rz:.165,color:0xf0b62f,w:[['head',1]]},{y:HY+.215,rx:.09,rz:.1,color:0xf0b62f,w:[['head',1]]},{y:HY+.23,rx:.02,rz:.02,color:0xf0b62f,w:[['head',1]]}],18);}
  if(role==='police') {b.tube([{y:HY+.085,rx:.152,rz:.17,color:0x1b2f57,w:[['head',1]]},{y:HY+.14,rx:.155,rz:.172,color:0x1b2f57,w:[['head',1]]},{y:HY+.175,rx:.185,rz:.2,color:0x223a69,w:[['head',1]]},{y:HY+.205,rx:.12,rz:.14,color:0x223a69,w:[['head',1]]}],18);b.box(0x111a2c,0,HY+.085,.18,.2,.014,.1,[['head',1]],[.25,0,0]);b.ball(0xd9b447,0,HY+.135,.172,.02,.024,.008,[['head',1]]);}
  return {geometry:b.geometry(),map:paint(look,skin,hairColor,iris,outfit)};
}

const cache=new Map<string,{geometry:T.BufferGeometry;material:T.MeshStandardMaterial;used:number}>();
export type Pose='none'|ActivityKind|Gesture|'work'|'talk'|'wave';
export type Motion={speed?:number;riding?:boolean;carrying?:boolean;pose?:Pose;prop?:Prop;blink?:boolean};

export function person(top:number,npc=false,look:Record<string,string>={},extra:Omit<Outfit,'top'>&{age?:number}={}) {
  const {age,...clothes}=extra, outfit={top,...clothes};
  const key=JSON.stringify([look.hat,look.bag,look.accessory,look.faceModel,look.appearance,look.skin,look.hair,look.hairColor,look.face,look.eyes,look.beard,look.glasses,outfit,(age??0)>=60]);
  let shared=cache.get(key);
  if(!shared) {
    const {geometry,map}=build(look,outfit,age);
    shared={geometry,material:new T.MeshStandardMaterial({map,vertexColors:true,roughness:.78,envMapIntensity:.4}),used:0};
    cache.set(key,shared);
  }
  shared.used++;
  const entry=shared, group=new T.Group(), bones=names.map(n=>{const bone=new T.Bone();bone.name=n;return bone;});
  const bone=Object.fromEntries(names.map((n,i)=>[n,bones[i]])) as Record<Bone,T.Bone>;
  for(const n of names) {
    const p=parents[n],[x,y,z]=joints[n];
    if(p) {const [px,py,pz]=joints[p];bone[n].position.set(x-px,y-py,z-pz);bone[p].add(bone[n]);}
  }
  const mesh=new T.SkinnedMesh(entry.geometry,entry.material);
  mesh.add(bone.root);mesh.bind(new T.Skeleton(bones));
  mesh.castShadow=true;mesh.receiveShadow=true;
  // Poses never leave this sphere, so it replaces per-frame skinned bounds.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.7);
  const wide=look.build==='İnce'?.92:look.build==='Geniş'?1.13:1, tall=look.height==='Kısa'?.94:look.height==='Uzun'?1.06:1;
  group.scale.set(wide,tall,wide);group.add(mesh);
  const helmet=new T.Mesh(new T.SphereGeometry(.2,20,14),helmetMaterial);helmet.scale.set(.95,1.08,1.05);helmet.position.set(0,.17,0);helmet.visible=false;bone.head.add(helmet);
  const visor=new T.Mesh(new T.SphereGeometry(.2,16,8,Math.PI*.2,Math.PI*.6,Math.PI*.4,Math.PI*.22),visorMaterial);visor.scale.set(.98,1.08,1.1);visor.position.copy(helmet.position);visor.visible=false;bone.head.add(visor);
  // Eyelids close for a blink and while asleep; the blanket covers a sleeper.
  const lidMaterial=new T.MeshStandardMaterial({color:shade(skins[look.skin]??skins.Buğday,.86),roughness:.78,envMapIntensity:.4});
  const lids=[-1,1].map(s=>{const lid=new T.Mesh(lidShape,lidMaterial);lid.scale.set(.035,.023,.01);lid.position.set(s*.058,HY+.014-joints.head[1],.146);lid.rotation.y=s*.2;lid.visible=false;bone.head.add(lid);return lid;});
  const blanket=new T.Mesh(blanketShape,blanketMaterial);blanket.scale.set(1.2,1.02,.72);blanket.rotation.x=Math.PI/2;blanket.position.set(0,.16,.43);blanket.visible=false;blanket.castShadow=true;group.add(blanket);
  const held:Partial<Record<Prop,T.Group>>={};
  const hold=(prop?:Prop)=>{
    if(prop&&!held[prop]) {const item=held[prop]=heldItem(prop);(prop==='box'?bone.chest:bone.handR).add(item);}
    for(const name in held) held[name as Prop]!.visible=name===prop;
  };
  const hipsY=joints.hips[1];
  // Every frame eases toward the target angles, so changes between poses never jump.
  const now:Partial<Record<Bone,[number,number,number]>>={};
  let lift=0, stride=0, last=0, gait=0;
  const set=(goal:Partial<Record<Bone,[number,number,number]>>,k:number)=>{
    for(const n of names) {
      if(n==='root') continue;
      const g=goal[n]??[0,0,0],c=now[n]??=[0,0,0];
      for(let i=0;i<3;i++) c[i]+=(g[i]-c[i])*k;
      bone[n].rotation.set(c[0],c[1],c[2]);
    }
  };
  return {group,mesh,dispose(){
    group.removeFromParent();for(const name in held) held[name as Prop]!.traverse(node=>{if(node instanceof T.Mesh){node.geometry.dispose();(node.material as T.Material).dispose();}});lidMaterial.dispose();mesh.skeleton.dispose();helmet.geometry.dispose();visor.geometry.dispose();
    if(--entry.used<=0) {entry.geometry.dispose();entry.material.map?.dispose();entry.material.dispose();cache.delete(key);}
  },
  animate(time:number,motion:Motion={}) {
    const {speed=0,riding=false,carrying=false,pose='none'}=motion, dt=Math.min(.1,Math.max(0,time-last));last=time;
    helmet.visible=visor.visible=riding;
    hold(riding?undefined:motion.prop);
    blanket.visible=pose==='sleep';
    for(const lid of lids) lid.visible=pose==='sleep'||motion.blink!==false&&time%3.7<.12;
    const moving=speed>.3&&!riding, run=T.MathUtils.clamp((speed-5)/3,0,1);
    gait+=((moving?1:0)-gait)*Math.min(1,dt*10);
    stride+=dt*(moving?7.2+run*3.2:0);
    const s=Math.sin(stride)*gait, c=Math.cos(stride)*gait, breath=Math.sin(time*1.9);
    const goal:Partial<Record<Bone,[number,number,number]>>={};
    let up=0, k=Math.min(1,dt*12);
    let root:[number,number,number]=[0,0,0];
    if(riding) {
      goal.hips=[0,0,0];goal.spine=[.28,0,0];goal.head=[-.2,0,0];up=-.0;
      for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`leg${L}`]=[-1.15,0,q*.32];goal[`shin${L}`]=[1.5,0,0];goal[`arm${L}`]=[-1.05,0,q*.12];goal[`fore${L}`]=[-.3,0,0];}
    } else if(moving||pose==='none'||pose==='work') {
      k=moving?Math.min(1,dt*22):k;
      const amp=.5+run*.35, sway=.03+run*.05;
      goal.hips=[run*.06*gait,s*.1,c*.03];goal.spine=[.02+run*.14*gait,-s*.12,0];goal.chest=[breath*.012,-s*.06,0];goal.head=[-run*.1*gait,s*.08+(moving?0:Math.sin(time*.5)*.14),0];
      for(const [L,q] of [['L',1],['R',-1]] as const) {
        const swing=s*q, knee=Math.max(0,c*q*-1);
        goal[`leg${L}`]=[-swing*amp,0,0];goal[`shin${L}`]=[(.12+knee*(.75+run*.6))*gait,0,0];goal[`foot${L}`]=[swing*.18-knee*.15,0,0];
        goal[`arm${L}`]=[swing*amp*.9,0,q*(.06+sway)+breath*.006*q];goal[`fore${L}`]=[-(.18+run*.95*gait+Math.max(0,-swing)*.25),0,0];
      }
      up=Math.abs(s)*(.025+run*.03)-.012*gait;
      if(carrying||motion.prop==='box'||pose==='work') for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.62,0,-q*.04];goal[`fore${L}`]=[-.95+(pose==='work'?Math.sin(time*5+q)*.2:0),0,-q*.12];}
    } else if(pose==='sleep') {
      // On the back, arms resting, slow breathing.
      root=[-Math.PI/2,0,0];goal.chest=[breath*.03,0,0];goal.head=[.12,Math.sin(time*.2)*.25,0];
      goal.armL=[-.25,0,.28];goal.armR=[-.5,0,-.3];goal.foreR=[-1,0,.5];goal.legL=[-.04,0,.09];goal.legR=[-.3,0,-.16];goal.shinR=[.5,0,0];k=Math.min(1,dt*5);
    } else if(pose==='rest') {
      up=-.33+breath*.004;goal.hips=[-.08,0,0];goal.spine=[-.06,0,0];goal.head=[.12+Math.sin(time*.4)*.1,Math.sin(time*.33)*.4,0];
      for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`leg${L}`]=[-1.42,0,q*.1];goal[`shin${L}`]=[1.4+Math.sin(time*.9)*.03*(q+1),0,0];goal[`arm${L}`]=[-.5,0,q*.14];goal[`fore${L}`]=[-.75,0,-q*.2];}
    } else if(pose==='sport') {
      // Pull-ups: hang from the bar, rise and lower.
      const rise=T.MathUtils.smoothstep(Math.sin(time*2.1),-.8,.8);up=.46+rise*.33;k=Math.min(1,dt*16);
      goal.head=[-.25*rise,0,0];goal.spine=[-.08,0,0];
      for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-2.95+rise*1.15,0,q*(.35+rise*.35)];goal[`fore${L}`]=[-.15-rise*1.65,0,0];goal[`leg${L}`]=[.1,0,q*.03];goal[`shin${L}`]=[.75+rise*.3,0,0];goal[`foot${L}`]=[.4,0,0];}
    } else if(pose==='shower') {
      const scrub=Math.sin(time*7);goal.head=[-.18,Math.sin(time*1.1)*.25,0];goal.spine=[.03,Math.sin(time*1.1)*.12,0];
      goal.armL=[-2.15+scrub*.1,0,.2];goal.foreL=[-1.9+scrub*.25,0,0];goal.armR=[-2.15-scrub*.1,0,-.2];goal.foreR=[-1.9-scrub*.25,0,0];
    } else if(pose==='social'||pose==='talk') {
      const t=time*1.6, wave=Math.sin(time*.5)>.55;
      goal.hips=[0,Math.sin(time*.7)*.06,Math.sin(time*.7)*.03];goal.spine=[.03,Math.sin(t)*.1,0];goal.head=[Math.sin(t*1.7)*.1,Math.sin(t*.6)*.22,Math.sin(t)*.05];
      goal.armR=wave?[-2.5,0,-.35]:[-.45+Math.sin(t)*.22,0,-.2];goal.foreR=wave?[-.5,0,Math.sin(time*9)*.45]:[-1.25+Math.sin(t*1.3)*.35,0,.25];
      goal.armL=[-.3-Math.sin(t+1)*.16,0,.16];goal.foreL=[-1.05+Math.sin(t*1.1+2)*.3,0,-.3];
    } else if(pose==='wave') {goal.armR=[-2.6,0,-.35];goal.foreR=[-.45,0,Math.sin(time*9)*.5];goal.head=[0,0,.06];}
    else if(pose==='phone') {goal.head=[.42,0,0];goal.armR=[-.62,0,.05];goal.foreR=[-1.45,0,.25];goal.armL=[-.15,0,.08];goal.foreL=[-.25,0,0];}
    else if(pose==='drink'||pose==='eat') {
      // The hand comes up to the mouth; a drink stays there, food goes down again between bites.
      const up2=pose==='drink'?T.MathUtils.smoothstep(Math.sin(time*2.2),-.9,-.2):T.MathUtils.smoothstep(Math.sin(time*4),-.3,.5);
      goal.armR=[-.35-up2*.75,0,.1+up2*.3];goal.foreR=[-1.25-up2*1.05,0,.25+up2*.35];goal.head=[pose==='drink'?-.28*up2:Math.sin(time*11)*.04,0,0];
      goal.armL=[-.1,0,.1];goal.foreL=[-.25,0,0];
    } else if(pose==='stock') {const r=Math.sin(time*4.5);for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-1.35-r*.3*q,0,-q*.06];goal[`fore${L}`]=[-.45+r*.2*q,0,0];}goal.spine=[.08,0,0];}
    else if(pose==='cut') {goal.armR=[-1.25+Math.sin(time*3)*.1,0,.1];goal.foreR=[-.55+Math.sin(time*14)*.14,0,.15];goal.armL=[-1.15,0,-.12];goal.foreL=[-.6+Math.sin(time*2)*.15,0,-.1];goal.head=[.22,Math.sin(time*1.3)*.15,0];goal.spine=[.06,0,0];}
    else if(pose==='type') {for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.5,0,-q*.04];goal[`fore${L}`]=[-.95+Math.sin(time*13+q*1.6)*.1,0,-q*.14];}goal.head=[.25,0,0];goal.spine=[.12,0,0];}
    else if(pose==='pick') {const d=T.MathUtils.smoothstep(Math.sin(time*3.2-1.4),-1,.6);up=-.3*d;goal.spine=[.75*d,0,0];goal.head=[-.25*d,0,0];for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`leg${L}`]=[-.9*d,0,q*.1];goal[`shin${L}`]=[1.35*d,0,0];goal[`foot${L}`]=[-.45*d,0,0];goal[`arm${L}`]=[-.75*d,0,-q*.04];goal[`fore${L}`]=[-.4,0,0];}}
    else if(pose==='hand') {const r=T.MathUtils.smoothstep(Math.sin(time*3),-.6,.6);for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.5-r*.75,0,-q*.06];goal[`fore${L}`]=[-.9+r*.7,0,0];}goal.spine=[.1*r,0,0];goal.head=[.05,0,0];}
    else if(pose==='read') {goal.head=[.38,Math.sin(time*.9)*.1,0];for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-.55,0,-q*.05];goal[`fore${L}`]=[-1.25,0,-q*.2];}}
    else if(pose==='sweep') {const r=Math.sin(time*3.4);goal.spine=[.3,r*.3,0];goal.head=[.2,-r*.15,0];goal.armR=[-.75+r*.25,0,-.12];goal.foreR=[-.5,0,.1];goal.armL=[-.95-r*.2,0,.1];goal.foreL=[-.7,0,-.25];}
    else if(pose==='hammer') {const r=T.MathUtils.smoothstep(Math.sin(time*7),-.5,.8);goal.armR=[-1.1-r*.75,0,.05];goal.foreR=[-.6-r*.6,0,.12];goal.armL=[-.75,0,-.1];goal.foreL=[-.8,0,-.15];goal.head=[.25,0,0];goal.spine=[.14-r*.1,0,0];}
    else if(pose==='stir') {goal.armR=[-.85+Math.sin(time*5)*.14,0,Math.cos(time*5)*.16];goal.foreR=[-.75,0,.1];goal.armL=[-.7,0,-.05];goal.foreL=[-.8,0,-.1];goal.head=[.28,0,0];goal.spine=[.12,0,0];}
    else if(pose==='steer') {const r=Math.sin(time*1.8);for(const [L,q] of [['L',1],['R',-1]] as const) {goal[`arm${L}`]=[-1.05+r*.22*q,0,-q*.04];goal[`fore${L}`]=[-.55-r*.15*q,0,-q*.1];}goal.head=[0,r*.15,0];}
    set(goal,k);
    lift+=(up-lift)*k;
    bone.hips.position.y=hipsY+lift;
    bone.root.rotation.set(root[0],root[1],root[2]);
    // Lying down turns the whole body around the middle of the back.
    bone.root.position.set(0,root[0]?.12:0,root[0]?.92:0);
  }};
}
function heldItem(prop:Prop) {
  const group=new T.Group(), add=(geometry:T.BufferGeometry,color:number,x=0,y=0,z=0)=>{const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.5}));mesh.position.set(x,y,z);mesh.castShadow=true;group.add(mesh);return mesh;};
  if(prop==='box') {add(new T.BoxGeometry(.42,.3,.32),0xb98a56);add(new T.BoxGeometry(.43,.05,.1),0xe6d3a8);group.position.set(0,-.12,.38);return group;}
  if(prop==='water') {add(new T.CylinderGeometry(.038,.038,.17,12),0x6fc3e8);add(new T.CylinderGeometry(.02,.03,.05,10),0x2f7fb0,0,.1);}
  if(prop==='apple') {add(new T.SphereGeometry(.055,14,10),0xd8443a);add(new T.CylinderGeometry(.006,.006,.04,6),0x5a4332,0,.06);}
  if(prop==='sandwich') {add(new T.BoxGeometry(.15,.035,.1),0xe2b26b,0,.035);add(new T.BoxGeometry(.16,.02,.11),0x6fa544);add(new T.BoxGeometry(.15,.035,.1),0xe2b26b,0,-.03);}
  if(prop==='paper') {add(new T.BoxGeometry(.24,.005,.32),0xfafaf5);for(let i=0;i<4;i++) add(new T.BoxGeometry(.17,.002,.012),0x8593a0,0,.004,-.1+i*.06);}
  if(prop==='comb') add(new T.BoxGeometry(.03,.02,.2),0x2a2f33);
  if(prop==='scissors') for(const s of [-1,1]) add(new T.BoxGeometry(.014,.01,.2),0xc5ccd0).rotation.y=s*.2;
  if(prop==='clipper') {add(new T.BoxGeometry(.05,.045,.15),0x24525c);add(new T.BoxGeometry(.055,.02,.03),0xc5ccd0,0,0,.085);}
  const stick=(color:number,length:number)=>add(new T.CylinderGeometry(.016,.016,length,8),color,0,-length*.3);
  if(prop==='tray') {add(new T.CylinderGeometry(.18,.18,.015,24),0xb9c2c7,0,.02,.1);add(new T.CylinderGeometry(.04,.03,.09,12),0xf4f2ec,.05,.07,.1);add(new T.CylinderGeometry(.04,.03,.09,12),0xf4f2ec,-.06,.07,.12);}
  if(prop==='cup') add(new T.CylinderGeometry(.045,.035,.1,14),0xf4f2ec);
  if(prop==='broom') {stick(0xc49a6a,1.1);add(new T.BoxGeometry(.3,.14,.08),0xd9b25a,0,-.88);}
  if(prop==='shovel') {stick(0x8d6a48,1);add(new T.BoxGeometry(.2,.26,.03),0x8d9ba3,0,-.9);}
  if(prop==='radio') {add(new T.BoxGeometry(.06,.14,.04),0x22292e);add(new T.CylinderGeometry(.008,.008,.12,6),0x22292e,.02,.12);}
  if(prop==='keys') {add(new T.TorusGeometry(.04,.008,6,16),0xc49a4a);add(new T.BoxGeometry(.015,.09,.01),0xc49a4a,0,-.07);}
  if(prop==='wrench') {add(new T.BoxGeometry(.03,.22,.02),0xa9b3b8);add(new T.TorusGeometry(.035,.014,6,14,4.6),0xa9b3b8,0,.13);}
  if(prop==='hammer') {add(new T.CylinderGeometry(.014,.016,.28,8),0x9a6a3c);add(new T.BoxGeometry(.13,.05,.05),0x6f7a80,0,.14);}
  if(prop==='brush') {add(new T.CylinderGeometry(.012,.014,.16,8),0x9a6a3c);add(new T.BoxGeometry(.09,.07,.025),0x3f9a8a,0,.11);}
  if(prop==='torch') {add(new T.CylinderGeometry(.016,.016,.22,8),0x4a545b);add(new T.SphereGeometry(.03,10,8),0xffd98a,0,.14);}
  if(prop==='pan') {add(new T.CylinderGeometry(.13,.11,.04,20),0x2a3238,0,.02,.2);add(new T.BoxGeometry(.03,.02,.2),0x2a3238,0,.02,.02);}
  if(prop==='bread') {add(new T.BoxGeometry(.04,.02,.5),0xc49a6a,0,0,.2);add(new T.SphereGeometry(.1,12,8),0xd9a45a,0,.06,.46);}
  if(prop==='stethoscope') {add(new T.TorusGeometry(.07,.01,6,18,4.4),0x2a3238);add(new T.CylinderGeometry(.03,.03,.015,14),0xa9b3b8,0,-.1);}
  if(prop==='medicine') {add(new T.BoxGeometry(.12,.07,.08),0xf4f2ec);add(new T.BoxGeometry(.05,.015,.082),0x4f9a63);}
  if(prop==='book') {add(new T.BoxGeometry(.18,.04,.24),0x8a3a3a);add(new T.BoxGeometry(.17,.03,.23),0xf4f2ec,.01,.005);}
  if(prop==='net') add(new T.TorusKnotGeometry(.1,.018,48,5),0xd9d2b8);
  if(prop==='bucket') {add(new T.CylinderGeometry(.11,.08,.18,16),0x3f7fb0,0,-.14);add(new T.TorusGeometry(.1,.008,6,16,Math.PI),0xa9b3b8,0,-.05);}
  if(prop==='hose') {add(new T.CylinderGeometry(.025,.04,.24,12),0xc49a4a,0,0,.1);add(new T.CylinderGeometry(.03,.03,.3,10),0xd8503f,0,0,-.14);}
  if(prop==='phone') add(new T.BoxGeometry(.075,.012,.15),0x20282e);
  group.position.set(0,-.1,.04);
  return group;
}
const helmetMaterial=new T.MeshStandardMaterial({color:0xd9833f,roughness:.3});
const lidShape=new T.SphereGeometry(1,12,8), blanketShape=new T.CapsuleGeometry(.36,.75,6,18);
const blanketMaterial=new T.MeshStandardMaterial({color:0x3b78a8,roughness:.95});
const visorMaterial=new T.MeshStandardMaterial({color:0x1f2a30,roughness:.1});

/** Stand-in residents: varied looks, clothes and jobs. */
export const residents:{look:Record<string,string>;extra:Omit<Outfit,'top'>&{age?:number};top:number}[]=[
  {look:{faceModel:'Kadın',hair:'Uzun',hairColor:'Kumral',skin:'Açık',eyes:'Yeşil',bag:'Omuz çantası'},top:0xc05a6b,extra:{bottom:0x3b3f55}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Siyah',skin:'Buğday',beard:'Kirli sakal',face:'Köşeli'},top:0x2f4a66,extra:{bottom:0x22303c,shoes:0x2a211b,role:'office'}},
  {look:{faceModel:'Kadın',hair:'Topuz',hairColor:'Siyah',skin:'Esmer'},top:0x4f8f88,extra:{bottom:0x6b5a4b}},
  {look:{faceModel:'Erkek',hair:'Kıvırcık',hairColor:'Kahve',skin:'Koyu',build:'Geniş'},top:0xe07f2d,extra:{bottom:0x46525a,shoes:0x8a5a34,role:'worker'}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Kumral',skin:'Buğday',face:'Köşeli'},top:0x2b477d,extra:{bottom:0x1f2f52,shoes:0x1b1b1d,role:'police'}},
  {look:{faceModel:'Kadın',hair:'At kuyruğu',hairColor:'Bakır',skin:'Açık',eyes:'Mavi',glasses:'İnce',bag:'Sırt çantası',accessory:'Kulaklık'},top:0xe9c15e,extra:{bottom:0x2f5f7c}},
  {look:{faceModel:'Kadın',hair:'Kâkül',hairColor:'Siyah',skin:'Porselen'},top:0xf1f4f3,extra:{bottom:0x7fb0b8,role:'nurse'}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Kır',skin:'Açık',glasses:'İnce',beard:'Bıyık',hat:'Fötr'},top:0x7a6a55,extra:{bottom:0x4b463f,age:63}},
  {look:{faceModel:'Kadın',hair:'Dalgalı',hairColor:'Sarı',skin:'Açık',build:'İnce',hat:'Hasır şapka'},top:0x8c6fb0,extra:{bottom:0x2d2f3a}},
  {look:{faceModel:'Kadın',hair:'Topuz',hairColor:'Siyah',skin:'Buğday'},top:0x22324c,extra:{bottom:0x1b2538,shoes:0x17171a,role:'pilot'}},
  {look:{faceModel:'Erkek',hair:'Kısa',hairColor:'Kır',skin:'Bronz',beard:'Sakal'},top:0x27517a,extra:{bottom:0xe6e4da,role:'captain'}},
  {look:{faceModel:'Erkek',hair:'Tıraşlı',hairColor:'Siyah',skin:'Esmer'},top:0x5b6a42,extra:{bottom:0x4b5838,shoes:0x2d2a20,role:'soldier'}},
  {look:{faceModel:'Kadın',hair:'At kuyruğu',hairColor:'Kahve',skin:'Açık'},top:0x9a6a3c,extra:{bottom:0x3f5a77,role:'farmer'}},
  {look:{faceModel:'Erkek',hair:'Dalgalı',hairColor:'Kahve',skin:'Bronz',beard:'Sakal',hat:'Bere',accessory:'Atkı'},top:0x5d7f4a,extra:{bottom:0x6d5b43}},
];
