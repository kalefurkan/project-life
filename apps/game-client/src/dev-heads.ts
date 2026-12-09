import * as T from 'three';
import {person} from './art/character';
import {humanReady} from './art/character';

/** Development page: the female and male model side by side from the front, three-quarter and side. */
const q=new URLSearchParams(location.search);
const hair=q.get('hair')??'Dalgalı', skin=q.get('skin')??'Buğday', eyes=q.get('eyes')??'Ela', body=q.get('mode')==='body';
const extra=Object.fromEntries([...q].filter(([k])=>!['hair','skin','eyes','mode','w','h','cy','d','role','pose','prop'].includes(k)));
const W=Number(q.get('w')??1500), H=Number(q.get('h')??(body?900:700));
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(W,H);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02;
r.shadowMap.enabled=true;document.body.append(r.domElement);
const scene=new T.Scene();scene.background=new T.Color(0x2a2045);
scene.add(new T.HemisphereLight(0xfff6ea,0xe0b795,1.9));
const key=new T.DirectionalLight(0xfff0dc,2.4);key.position.set(-2.4,4,4.2);
const fill=new T.DirectionalLight(0xcfe6f5,.8);fill.position.set(4,1.4,2);
const rim=new T.DirectionalLight(0xdabfff,2.2);rim.position.set(1.6,3,-4);scene.add(key,fill,rim);
const views=body?[0,-.75,-Math.PI/2,Math.PI]:[0,-.75,-Math.PI/2];
const people:{model:ReturnType<typeof person>;cam:T.PerspectiveCamera;x:number;y:number;w:number;h:number}[]=[];
const rows=['Kadın','Erkek'];
rows.forEach((faceModel,row)=>views.forEach((turn,col)=>{
  const model=person(0x5b4a8a,false,{faceModel,hair,skin,eyes,hairColor:q.get('hairColor')??'Kahve',...extra},{bottom:0x2d3550,role:(q.get('role')??undefined) as any});
  model.group.rotation.y=turn;for(let t=0;t<40;t++) model.animate(1+t*.1,{blink:false,pose:(q.get('pose')??'none') as any,prop:(q.get('prop')??undefined) as any});
  const s=new T.Scene();s.add(model.group);
  const w=W/views.length,h=H/2;
  const cam=new T.PerspectiveCamera(body?24:20,w/h,.01,30);
  const tall=model.group.scale.y;
  if(body) {cam.position.set(0,.92*tall,4.8);cam.lookAt(0,.86*tall,0);} else {const cy=Number(q.get('cy')??(faceModel==='Erkek'?1.64:1.52)), d=Number(q.get('d')??1.1);cam.position.set(0,(cy+.02)*tall,d);cam.lookAt(0,cy*tall,0);}
  people.push({model,cam,x:col*w,y:(1-row)*h,w,h});
  (model as any).scene=s;
}));
const draw=()=>{
  r.setScissorTest(true);
  for(const p of people) {
    const s=(p.model as any).scene as T.Scene;s.add(key,fill,rim,scene.children[0].clone());s.background=scene.background;
    r.setViewport(p.x,p.y,p.w,p.h);r.setScissor(p.x,p.y,p.w,p.h);r.render(s,p.cam);
  }
};
(window as any).people=people;(window as any).draw=draw;humanReady().then(()=>setTimeout(()=>{draw();(window as any).ready=true;},50));
