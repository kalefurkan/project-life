import {chromium} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {setup} from './three-page.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../asset-pipeline/package.json',import.meta.url));
const validator=require('gltf-validator');
const folder='.local/motion',gallery='docs/design/motion';
mkdirSync(gallery,{recursive:true});
const clips=JSON.parse(readFileSync(folder+'/index.json'));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();
 await setup(page);
 await page.evaluate(async()=>{
  const T=await import('/build/three.module.js');
  const {GLTFLoader}=await import('/examples/jsm/loaders/GLTFLoader.js');
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(576,576);
  renderer.shadowMap.enabled=true;
  const scene=new T.Scene();
  scene.background=new T.Color(0xf2f0e9);
  const sun=new T.DirectionalLight(0xfff3db,2.1);
  sun.position.set(5,9,6);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.004;
  Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,far:25});
  scene.add(sun,new T.HemisphereLight(0xfff9f0,0xb2b7c4,1.8));
  const floor=new T.Mesh(new T.PlaneGeometry(20,20),new T.ShadowMaterial({opacity:.15}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true;scene.add(floor);
  const camera=new T.OrthographicCamera(-1.14,1.14,1.14,-1.14,.01,50);
  window.record=async(base64,id)=>{
   const {scene:actor,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer,'');
   actor.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});
   const mixer=new T.AnimationMixer(actor),clip=animations[0];
   mixer.clipAction(clip).play();
   const frames=[],bounds=new T.Box3();
   scene.add(actor);
   const count=Math.round(clip.duration*24);
   for(let i=0;i<count;i++){
    mixer.setTime(i/24);
    actor.updateMatrixWorld(true);
    bounds.expandByObject(actor,true);
   }
   const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
   floor.position.y=bounds.min.y-.003;
   camera.position.copy(center).add(new T.Vector3(id==='sit'?6:4,2.2,6));
   camera.lookAt(center);
   camera.zoom=1.85/Math.max(1.65,size.y,Math.hypot(size.x,size.z));
   camera.updateProjectionMatrix();
   for(let i=0;i<count;i++){
    mixer.setTime(i/24);
    renderer.render(scene,camera);
    frames.push(renderer.domElement.toDataURL('image/png').split(',')[1]);
   }
   scene.remove(actor);
   actor.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
   return {frames,size:size.toArray()};
  };
 });
 for(const clip of clips){
  const {id}=clip;
  if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue;
  const bytes=readFileSync(folder+'/'+id+'.glb');
  const check=await validator.validateBytes(new Uint8Array(bytes));
  assert.equal(check.issues.numErrors,0);
  const {frames,size}=await page.evaluate(([data,id])=>window.record(data,id),[bytes.toString('base64'),id]);
  assert(new Set(frames).size>5,id);
  console.log(id,frames.length,size);
  execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','24','-f','image2pipe','-i','-','-c:v','libx264','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',gallery+'/'+id+'.mp4'],
   {input:Buffer.concat(frames.map(f=>Buffer.from(f,'base64')))});
  for(let i=0;i<4;i++)writeFileSync(folder+'/'+id+i+'.png',Buffer.from(frames[Math.floor(frames.length*i/4)],'base64'));
 }
 writeFileSync(gallery+'/index.json',JSON.stringify(clips,null,2)+'\n');
}finally{await browser.close()}
