import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Development page (/asset-lab.html, dev server only — not part of the game build): loads every optimised asset of
 * one quality profile from assets/optimized, lays them out on a grid, plays their clips and reports load time,
 * triangles, size and errors. ?profile=web|mobile|low, ?clip=walk|run|sit.
 * Assets load lazily (import.meta.glob without eager), the pattern the game should use for optional assets.
 */
const q=new URLSearchParams(location.search), profile=q.get('profile')??'web', clipName=q.get('clip')??'walk', only=q.get('only'), hoodId=q.get('hood');
const all=import.meta.glob('../../../assets/optimized/**/*.glb',{query:'?url',import:'default'}) as Record<string,()=>Promise<string>>;
const files=hoodId?[]:Object.entries(all).filter(([k])=>k.includes(`/optimized/${profile}/`)&&(!only||only.split(',').some(o=>k.split('/').pop()!.startsWith(o))));

const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(innerWidth,innerHeight);
r.toneMapping=T.ACESFilmicToneMapping;r.shadowMap.enabled=true;document.body.append(r.domElement);
const scene=new T.Scene();scene.background=new T.Color(0xcfd8de);
scene.add(new T.HemisphereLight(0xf4f1ea,0x8a8070,1.6));
const sun=new T.DirectionalLight(0xfff1dc,2.6);sun.position.set(-20,30,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,far:120});scene.add(sun);
const ground=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0x9fae8a,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const cam=new T.PerspectiveCamera(35,innerWidth/innerHeight,.1,500);cam.position.set(34,30,40);
const controls=new OrbitControls(cam,r.domElement);controls.target.set(12,1,6);controls.update();
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setSize(innerWidth,innerHeight);});

// ?hood=<id>&city=new: draws one neighbourhood (to check the city building set without unlocking it in the game).
let hoodTick:((t:number,dt:number)=>void)|undefined;
if(hoodId) {
  const {neighbourhood}=await import('./art/city/hood');
  const drawn=neighbourhood(hoodId as never);hoodTick=drawn.tick;scene.add(drawn.group);ground.visible=false;
  Object.assign(sun.shadow.camera,{left:-60,right:60,top:60,bottom:-60,far:160});sun.position.set(-30,50,30);
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const mixers:T.AnimationMixer[]=[];
type Row={name:string;ms:number;tris:number;kb:number;clips:string;error?:string};
const rows:Row[]=[];
const hud=document.getElementById('hud')!;
const show=()=>{hud.innerHTML=`<b>Profil: ${profile}</b> · ${rows.length}/${files.length} yüklendi<table>${rows.map(r=>`<tr><td>${r.error?'❌':'✅'} ${r.name}</td><td>${r.ms} ms</td><td>${r.tris} üçgen</td><td>${r.kb} KB</td><td>${r.error??r.clips}</td></tr>`).join('')}</table>`;};
let slot=0;
await Promise.all(files.map(async([path,url])=>{
  const name=path.split('/').pop()!.replace('.glb',''), at=slot++, t0=performance.now();
  try {
    const href=await url(), bytes=(await (await fetch(href)).arrayBuffer()).byteLength;
    const gltf=await loader.loadAsync(href);
    const root=gltf.scene;let tris=0;
    root.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh) return;m.castShadow=m.receiveShadow=true;
      // LOD nodes (<name>_LOD1..) are hidden here; the game would switch them with T.LOD by distance.
      if(/_LOD\d/.test(o.name)) {o.visible=false;return;}
      const g=m.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3;});
    const box=new T.Box3().setFromObject(root), size=box.getSize(new T.Vector3());
    const col=at%5,row=Math.floor(at/5);root.position.set(col*15,0,row*15);scene.add(root);
    if(gltf.animations.length) {const mx=new T.AnimationMixer(root);const clip=gltf.animations.find(a=>a.name===clipName)??gltf.animations[0];mx.clipAction(clip).play();mixers.push(mx);}
    rows.push({name:`${name} (${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)} m)`,ms:Math.round(performance.now()-t0),tris:Math.round(tris),kb:Math.round(bytes/1024),clips:gltf.animations.map(a=>a.name).join(', ')});
  } catch(e) {rows.push({name,ms:Math.round(performance.now()-t0),tris:0,kb:0,clips:'',error:String(e)});}
  show();
}));
{ // ızgarayı kadraja al
  if(hoodId) {controls.target.set(0,0,0);cam.position.set(55,70,85);controls.update();}
  else {
  const rowsN=Math.ceil(files.length/5), cx=Math.min(files.length,5)*15/2-7.5, cz=rowsN*15/2-7.5, d=Math.max(30,Math.max(5,rowsN)*15*.95);
  controls.target.set(cx,1,cz);cam.position.set(cx+d*.55,d*.75,cz+d*.85);
  const c=q.get('cam')?.split(',').map(Number); // ?cam=x,y,z,hedefX,hedefY,hedefZ
  if(c?.length===6&&c.every(Number.isFinite)) {cam.position.set(c[0],c[1],c[2]);controls.target.set(c[3],c[4],c[5]);}
  controls.update();
  }
}
Object.assign(window as any,{labCam:cam,labControls:controls,labScene:scene});(window as any).labReport=rows;(window as any).labReady=true;
const clock=new T.Clock();
r.setAnimationLoop(()=>{const dt=clock.getDelta();for(const m of mixers) m.update(dt);hoodTick?.(clock.elapsedTime,dt);r.render(scene,cam);});
