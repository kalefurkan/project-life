import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {Building} from '@life/world-system';
import table from './city-buildings.json';
import {styleOf} from './buildings';

/**
 * Phase 3: the Project Life city building set (tools/generators/city-building.py),
 * one low-poly model per place, built for its lot so it needs no scaling. Materials are named by role
 * (cb_wall, cb_trim, …) and painted here with the place's style colours, so every place keeps its identity.
 */
/** The building set is the default; `?city=old` shows the procedural buildings. */
export const newCity=typeof location==='undefined'||new URLSearchParams(location.search).get('city')!=='old';

type Entry={size:number[];sign:{z:number;w:number;h:number;out:number}|null};
const set=table as Record<string,Entry>;
const urls=import.meta.glob('../../../../assets/optimized/mobile/buildings/cb_*.glb',{query:'?url',import:'default',eager:true}) as Record<string,string>;
const urlOf=(id:string)=>Object.entries(urls).find(([p])=>p.endsWith(`/cb_${id}.glb`))?.[1];

/** Lots the set covers; the rest keep their procedural building. */
export const covered=(lots:readonly Building[])=>lots.filter(b=>set[b.id]&&urlOf(b.id));
export const signOf=(id:string)=>set[id]?.sign??null;

type Style=NonNullable<ReturnType<typeof styleOf>>;
const roles:Record<string,(s:Style)=>number|string>={
  cb_wall:s=>s.wall, cb_trim:s=>s.trim, cb_frame:s=>s.frame, cb_roof:s=>s.roof, cb_plinth:s=>s.plinth??0x8b8a85, cb_accent:s=>s.sign,
};

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache=new Map<string,Promise<T.Object3D>>();
const load=(id:string)=>{let p=cache.get(id);if(!p) {p=loader.loadAsync(urlOf(id)!).then(g=>g.scene);cache.set(id,p);}return p;};

export type Placement={model:string;x:number;z:number;face:number;scale:[number,number,number];style:Style|undefined};
/** Loads, paints and adds models; one GLB is fetched once and cloned. */
export async function place(group:T.Group,list:readonly Placement[]) {
  await Promise.all(list.map(async p=>{
    const o=(await load(p.model)).clone();
    o.traverse(c=>{
      const mesh=c as T.Mesh;if(!mesh.isMesh) return;
      mesh.castShadow=true;mesh.receiveShadow=true;
      const paint=(m:T.Material)=>{
        const role=roles[m.name];if(!role||!p.style) return m;
        const copy=(m as T.MeshStandardMaterial).clone();copy.color.set(role(p.style));return copy;
      };
      mesh.material=Array.isArray(mesh.material)?mesh.material.map(paint):paint(mesh.material);
    });
    o.position.set(p.x,0,p.z);
    o.rotation.y=[0,Math.PI/2,Math.PI,-Math.PI/2][p.face]!;
    o.scale.set(...p.scale);
    o.name='cb:'+p.model;
    group.add(o);
  }));
}

/** Çınar: every covered lot has its own model, built to size. */
export const placeBuildings=(group:T.Group,lots:readonly Building[])=>place(group,lots.map(b=>({model:b.id,x:b.x,z:b.z,face:b.face,scale:[1,1,1],style:styleOf(b.id)})));

/** Other neighbourhoods: workplaces get their own building, everything else the model of its kind. */
const workplaces:Record<string,string>={w_port:'w_port',w_mine:'w_mine',w_rail:'w_rail',w_fire:'w_fire',w_airport:'w_airport',w_workshop:'w_workshop',
  w_bakery:'w_bakery',w_depot:'w_depot',w_garage:'w_garage',w_court:'w_court',w_farm:'w_farm'};
const landmarks:Record<string,string>={icehouse:'w_fishmarket',beachbar:'beachbar',bazaar:'bazaar'};
export function modelFor(item:{kind:string;room?:string}):string|undefined {
  const id=(item.room&&workplaces[item.room])||landmarks[item.kind]||'k_'+item.kind;
  return set[id]&&urlOf(id)?id:undefined;
}
/** How a model is stretched onto an item: footprint exactly, height from the item (landmarks keep their proportions). */
export function fit(model:string,item:{kind:string;w:number;d:number;h:number}):[number,number,number] {
  const [w,d,h]=set[model]!.size as [number,number,number], sx=item.w/w, sz=item.d/d;
  return [sx,landmarks[item.kind]?(sx+sz)/2:item.h/h,sz];
}
