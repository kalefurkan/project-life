import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const models=read('apps/unity-client/Assets/StreamingAssets/World/config.json').vehicles;
const fleet=read('docs/design/vehicles/index.json');
assert.equal(new Set(fleet.map(m=>m.id)).size,25);
for(const m of models) assert(fleet.some(v=>v.id==='vh_'+m.id),m.id);
for(const {id,path} of fleet){
 const bytes=readFileSync(path);
 const {nodes,meshes,accessors}=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const bounds=[[],[],[]];
 let wheels=0;
 const near=(a,b)=>assert(Math.abs(a-b)<.001,id+' '+a+' vs '+b);
 for(const n of nodes){
  assert(!n.rotation&&!n.matrix&&!n.scale&&!n.children,id);
  const wheel=n.name.startsWith('Wheel_');
  if(wheel) wheels++;
  for(const [i,axis] of bounds.entries()){
   const values=meshes[n.mesh].primitives.flatMap(p=>{
    const {min,max}=accessors[p.attributes.POSITION];
    return [min[i],max[i]];
   });
   const shift=n.translation?.[i]??0;
   axis.push(Math.min(...values)+shift,Math.max(...values)+shift);
   if(wheel && i<2) near(Math.min(...values)+Math.max(...values),0);
   if(wheel && i===1) near(Math.min(...values)+shift,0);
  }
 }
 assert.equal(wheels,/^vh_(bicycle|motorbike|scooter)$/.test(id)?2:/^vh_(truck|tanker|mixer|garbage|fire)$/.test(id)?6:4,id);
 const [x,y,z]=bounds;
 near(Math.min(...y),0);
 const model=models.find(m=>'vh_'+m.id===id);
 if(model) for(const [axis,size] of [[x,model.length],[z,model.width]]){
  near(Math.min(...axis),-size/2);
  near(Math.max(...axis),size/2);
 }
}
console.log(fleet.length,'vehicles checked,',models.length,'matched to config');
