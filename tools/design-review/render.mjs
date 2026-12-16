// Render local review GLBs in an isolated page, using only installed Three.js modules.
import {chromium} from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {setup} from './three-page.mjs';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../asset-pipeline/package.json',import.meta.url));
const validator=require('gltf-validator');
const category=process.argv[2]??'buildings';
if(!/^[a-z-]+$/.test(category)) throw Error('Invalid category');
const atmosphere=category==='atmosphere';
const folder='assets/review/'+(atmosphere?'neighborhoods':category), gallery='docs/design/'+category;
mkdirSync(gallery,{recursive:true});
const files=new Map(readdirSync(folder).filter(n=>n.endsWith('.glb')).map(n=>[n.slice(0,-4),folder+'/'+n]));
if(atmosphere){
 const center=files.get('nb_center');
 files.clear();
 for(const time of ['day','dusk','night'])files.set(time,center);
}
if(category==='buildings')files.set('cb_market_v21','assets/generated/buildings/cb_market_v21.glb');
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
try {
 const page=await browser.newPage();
 await setup(page);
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
    const sky=new T.HemisphereLight(0xfff9f0,0xb2b7c4,1.8);scene.add(sky);
    const sun=new T.DirectionalLight(0xfff3db,2.1);
    sun.position.set(5,9,6);sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=.004;
    Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,far:25});
    scene.add(sun);
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.14}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const camera=new T.OrthographicCamera(-1,1,.75,-.75,.01,50);
    window.draw=async (base64,time)=>{
      const palettes={
       day:{background:0xc9dae1,sky:0xe1f2ff,ambient:1.8,sun:0xffefd1,power:2.1,pos:[5,9,6]},
       dusk:{background:0xcfaba1,sky:0xe1acb4,ambient:1.2,sun:0xffaf6c,power:2,pos:[8,2.7,4]},
       night:{background:0x25374e,sky:0x94baff,ambient:.78,sun:0xa3c6ff,power:.36,pos:[5,9,6]}
      };
      if(time){
        const p=palettes[time];
        scene.background.setHex(p.background);sky.color.setHex(p.sky);sky.intensity=p.ambient;
        sun.color.setHex(p.sun);sun.intensity=p.power;sun.position.set(...p.pos);
      }
      const lights=[];
      const {scene:root}=await loader.parseAsync(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)).buffer,'');
      let triangles=0;
      root.traverse(o=>{
        if(!o.isMesh)return;
        o.castShadow=o.receiveShadow=true;
        triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      });
      if(time==='night'){
        root.traverse(o=>{
          if(!o.isMesh)return;
          for(const mat of [o.material].flat()){
            if(mat.name.includes('lamp_glass')){mat.emissive.setHex(0xffba55);mat.emissiveIntensity=1.4;}
          }
        });
      }
      const box=new T.Box3().setFromObject(root,true),size=box.getSize(new T.Vector3());
      const center=box.getCenter(new T.Vector3());
      const factor=1/Math.max(...size.toArray());
      root.scale.multiplyScalar(factor);
      root.position.addScaledVector(center,-factor);
      scene.add(root);
      if(time==='night'){
        for(const x of [-7,9]){
          const light=new T.PointLight(0xffc06c,.07,.20,2);
          light.position.set((x-center.x)*factor,(3.18-center.y)*factor,(-3.15-center.z)*factor);
          scene.add(light);lights.push(light);
        }
      }
      floor.position.y=-size.y*factor/2-.002;
      if(isRoom)camera.position.set(4,7.8,6.8);else camera.position.set(4,3.4,6.8);camera.lookAt(0,0,0);camera.updateMatrixWorld();
      const frame=box.clone().applyMatrix4(new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z))
         .applyMatrix4(new T.Matrix4().makeScale(factor,factor,factor)).applyMatrix4(camera.matrixWorldInverse);
      const extent=frame.getSize(new T.Vector3());
      camera.zoom=.88*Math.min(2/extent.x,1.5/extent.y);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      const data=renderer.domElement.toDataURL('image/webp',.9).split(',')[1];
      scene.remove(root,...lights);
      root.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(const m of [o.material].flat())m.dispose();}});
      return {data,triangles,size:size.toArray().map(n=>+n.toFixed(2))};
    };
 },['rooms','neighborhoods','atmosphere'].includes(category));
 for(const [id,path] of files){
   const bytes=readFileSync(path);
   const check=await validator.validateBytes(new Uint8Array(bytes));
   if(check.issues.numErrors)throw Error(id+' '+JSON.stringify(check.issues.messages.slice(0,2)));
   const {data,triangles,size}=await page.evaluate(([s,time])=>window.draw(s,time),[bytes.toString('base64'),atmosphere?id:null]);
   if(!triangles||(!['rooms','neighborhoods','atmosphere'].includes(category)&&triangles>(['characters','uniforms'].includes(category)?8500:6000)))throw Error(id+' '+triangles);
   writeFileSync(gallery+'/'+id+'.webp',Buffer.from(data,'base64'));
   results.push({id,path,triangles,size,warnings:check.issues.numWarnings});
 }
 writeFileSync(gallery+'/index.json',JSON.stringify(results,null,2)+'\n');
 console.log(category,results.length,'validated');
}finally{await browser.close()}
