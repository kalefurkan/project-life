// Render local review GLBs in an isolated page, using only installed Three.js modules.
import {chromium} from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../asset-pipeline/package.json',import.meta.url));
const validator=require('gltf-validator');
const category=process.argv[2]??'buildings';
if(!/^[a-z-]+$/.test(category)) throw Error('Invalid category');
const folder='assets/review/'+category, gallery='docs/design/'+category;
mkdirSync(gallery,{recursive:true});
const files=new Map(readdirSync(folder).filter(n=>n.endsWith('.glb')).map(n=>[n.slice(0,-4),folder+'/'+n]));
if(category==='buildings')files.set('cb_market_v21','assets/generated/buildings/cb_market_v21.glb');
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
try {
 const page=await browser.newPage();
 await page.route('**/*',route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>'});
    if(!/^\/(build|examples)\/[a-zA-Z0-9_./-]+\.js$/.test(pathname))return route.abort();
    return route.fulfill({path:resolve('apps/game-client/node_modules/three',pathname.slice(1)),contentType:'application/javascript'});
 });
 await page.goto('http://review.invalid/');
 await page.evaluate(async isRoom=>{
    const T=await import('/build/three.module.js');
    const {GLTFLoader}=await import('/examples/jsm/loaders/GLTFLoader.js');
    const loader=new GLTFLoader();
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(isRoom?1600:640,isRoom?1200:480);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene();
    scene.background=new T.Color(0xf2f0e9);
    scene.add(new T.HemisphereLight(0xfff9f0,0xb2b7c4,1.8));
    const sun=new T.DirectionalLight(0xfff3db,2.1);
    sun.position.set(5,9,6);sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=.004;
    Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,far:25});
    scene.add(sun);
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.14}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const camera=new T.OrthographicCamera(-1,1,.75,-.75,.01,50);
    window.draw=async base64=>{
      const {scene:root}=await loader.parseAsync(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer,'');
      let triangles=0;
      root.traverse(o=>{
        if(!o.isMesh)return;
        o.castShadow=o.receiveShadow=true;
        triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      });
      const box=new T.Box3().setFromObject(root,true),size=box.getSize(new T.Vector3());
      const center=box.getCenter(new T.Vector3());
      const factor=1/Math.max(...size.toArray());
      root.scale.multiplyScalar(factor);
      root.position.addScaledVector(center,-factor);
      scene.add(root);floor.position.y=-size.y*factor/2-.002;
      if(isRoom)camera.position.set(4,7.8,6.8);else camera.position.set(4,3.4,6.8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      const frame=box.clone().applyMatrix4(new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z))
         .applyMatrix4(new T.Matrix4().makeScale(factor,factor,factor)).applyMatrix4(camera.matrixWorldInverse);
      const extent=frame.getSize(new T.Vector3());
      camera.zoom=.88*Math.min(2/extent.x,1.5/extent.y);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      const data=renderer.domElement.toDataURL('image/webp',.9).split(',')[1];
      scene.remove(root);
      root.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [o.material].flat())m.dispose();}});
      return {data,triangles,size:size.toArray().map(n=>+n.toFixed(2))};
    };
 },category==='rooms');
 for(const [id,path] of files){
   const bytes=readFileSync(path);
   const check=await validator.validateBytes(new Uint8Array(bytes));
   if(check.issues.numErrors)throw Error(id+' '+JSON.stringify(check.issues.messages.slice(0,2)));
   const {data,triangles,size}=await page.evaluate(s=>window.draw(s),bytes.toString('base64'));
   if(!triangles||(category!=='rooms'&&triangles>(['characters','uniforms'].includes(category)?8500:6000)))throw Error(id+' '+triangles);
   writeFileSync(gallery+'/'+id+'.webp',Buffer.from(data,'base64'));
   results.push({id,path,triangles,size,warnings:check.issues.numWarnings});
 }
 writeFileSync(gallery+'/index.json',JSON.stringify(results,null,2)+'\n');
 console.log(category,results.length,'validated');
}finally{await browser.close()}
