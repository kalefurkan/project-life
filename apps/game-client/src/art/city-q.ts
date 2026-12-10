import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {Building} from '@life/world-system';
import table from './city-buildings.json';
import {styleOf} from './buildings';

/**
 * Phase 3 pilot behind `?city=new`: the Project Life city building set (tools/generators/city-building.py),
 * one low-poly model per place, built for its lot so it needs no scaling. Materials are named by role
 * (cb_wall, cb_trim, …) and painted here with the place's style colours, so every place keeps its identity.
 */
export const newCity=typeof location!=='undefined'&&new URLSearchParams(location.search).get('city')==='new';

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
/** Loads each lot's model, paints it and adds it to the group. */
export async function placeBuildings(group:T.Group,lots:readonly Building[]) {
  await Promise.all(lots.map(async b=>{
    const url=urlOf(b.id);if(!url) return;
    const o=(await loader.loadAsync(url)).scene, style=styleOf(b.id);
    o.traverse(c=>{
      const mesh=c as T.Mesh;if(!mesh.isMesh) return;
      mesh.castShadow=true;mesh.receiveShadow=true;
      const paint=(m:T.Material)=>{
        const role=roles[m.name];if(!role||!style) return m;
        const copy=(m as T.MeshStandardMaterial).clone();copy.color.set(role(style));return copy;
      };
      mesh.material=Array.isArray(mesh.material)?mesh.material.map(paint):paint(mesh.material);
    });
    o.position.set(b.x,0,b.z);
    o.rotation.y=[0,Math.PI/2,Math.PI,-Math.PI/2][b.face]!;
    o.name='cb:'+b.id;
    group.add(o);
  }));
}
