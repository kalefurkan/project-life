import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {Building} from '@life/world-system';
import sizes from './kenney-buildings.json';
import {wallColor} from './buildings';

/**
 * Phase 3 pilot: Kenney City Kit buildings (CC0) in the starting district behind `?city=new`.
 * Each lot gets the model whose footprint fits best; the model is scaled uniformly by at most ±20 % around
 * its pack's base size (commercial ×8, suburban ×6; the GLBs are imported at ×10 and ×6) and centred, so it never leaves the lot the game collides against. Name boards stay procedural.
 */
export const newCity=typeof location!=='undefined'&&new URLSearchParams(location.search).get('city')==='new';

const urls=import.meta.glob('../../../../assets/optimized/mobile/buildings/kn_building_*.glb',{query:'?url',import:'default',eager:true}) as Record<string,string>;
const idOf=(path:string)=>path.split('/').pop()!.replace('.glb','');
const commercial=/^kn_building_[a-n]$/, suburban=/^kn_building_type_[a-u]$/;
/** Lots that keep their procedural look: construction site and greenhouse are gameplay props, not houses. */
const keep=new Set(['site','greenhouse','barn']);
const homes=new Set(['terrace','villa']);

type Model={id:string;scene:T.Object3D};
let models:Model[]|undefined;
async function load():Promise<Model[]> {
  if(models) return models;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const list=await Promise.all(Object.entries(urls).filter(([p])=>commercial.test(idOf(p))||suburban.test(idOf(p))).map(async([p,url])=>{
    const scene=(await loader.loadAsync(url)).scene;
    scene.traverse(o=>{if((o as T.Mesh).isMesh){o.castShadow=true;o.receiveShadow=true;}});
    return {id:idOf(p),scene};
  }));
  return models=list;
}

export type Pick={b:Building;model:string;scale:number};
/** Chooses a model per lot from the static size table (kenney-buildings.json, written by the asset tools).
 *  Lots with no model in range keep their procedural building. */
export function choose(lots:readonly Building[]):Pick[] {
  const used=new Map<string,number>(), picks:Pick[]=[];
  for(const b of [...lots].sort((p,q)=>q.w*q.d-p.w*p.d)) {
    if(keep.has(b.id)) continue;
    const sideways=b.face%2===1, w=sideways?b.d:b.w, d=sideways?b.w:b.d;
    const home=homes.has(b.id), kind=home?suburban:commercial, base=home?1:.8;
    let best:Pick|undefined, bestScore=Infinity;
    const limit=Math.max(b.h*1.6,7.5); // Kenney floors are tall: prefer low models so streets stay visible from above
    for(const [id,m] of Object.entries(sizes as Record<string,{w:number;d:number;h:number}>)) {
      if(!kind.test(id)) continue;
      const s=Math.min(w/m.w,d/m.d);
      if(s/base<.8||s/base>1.2) continue;
      const score=(w*d-s*s*m.w*m.d)/(w*d)+(used.get(id)??0)*.2+Math.max(0,m.h*s-limit)/limit*4;
      if(score<bestScore) {bestScore=score;best={b,model:id,scale:s};}
    }
    if(best) {picks.push(best);used.set(best.model,(used.get(best.model)??0)+1);}
  }
  return picks;
}

/** Adds the chosen Kenney buildings to the group once the models have loaded. */
export async function placeBuildings(group:T.Group,picks:Pick[]) {
  const pool=await load();
  for(const p of picks) {
    const m=pool.find(x=>x.id===p.model);if(!m) continue;
    const o=m.scene.clone();
    o.scale.setScalar(p.scale);
    o.position.set(p.b.x,0,p.b.z);
    o.rotation.y=[0,Math.PI/2,Math.PI,-Math.PI/2][p.b.face]!;
    o.name='kn:'+p.b.id;
    const wall=wallColor(p.b.id);
    if(wall!==undefined) tint(o,wall);
    group.add(o);
  }
}

/** Kenney models share one palette texture: repaint only the wall texels
 *  (pack palette: walls are the white swatch) with the place's facade colour, keeping windows, roofs and trims from the pack. */
const tinted=new Map<number,T.Material>();
function tint(o:T.Object3D,hex:number) {
  o.traverse(c=>{
    const mesh=c as T.Mesh;if(!mesh.isMesh) return;
    let m=tinted.get(hex);
    if(!m) {
      const base=(mesh.material as T.MeshStandardMaterial).clone(), col=new T.Color(hex);
      base.onBeforeCompile=sh=>{
        sh.uniforms.uTint={value:col};
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTint;')
          .replace('#include <map_fragment>',`#include <map_fragment>
          {vec3 c=diffuseColor.rgb;float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
           if(hi>.6&&hi-lo<.15) diffuseColor.rgb=uTint;}`);
      };
      base.customProgramCacheKey=()=>'kn-tint';
      tinted.set(hex,m=base);
    }
    mesh.material=m;
  });
}
