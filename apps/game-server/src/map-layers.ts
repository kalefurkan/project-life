/** §41: the map editor's side of the server: what is published is laid over the running map. */
import type {FastifyInstance,FastifyRequest} from 'fastify';
import type {Pool,PoolClient} from 'pg';
import type {HoodZone} from '@life/shared';
import {applyLayers,emptyLayer,jobSpots,layerProblems,lotsOf,mapPointKinds,nearestWalkable,specOf,walkable,type MapLayer} from '@life/world-system';
import {audit,managers} from './panel.ts';
import {transaction} from './transaction.ts';

type Db=Pick<PoolClient,'query'>;
export type Layers=Partial<Record<HoodZone,MapLayer>>;

export async function publishedLayers(db:Db):Promise<Layers> {
  const {rows}=await db.query<{zone:HoodZone;layer:MapLayer}>('SELECT DISTINCT ON(zone) zone,layer FROM map_versions ORDER BY zone,version DESC');
  return Object.fromEntries(rows.map(row=>[row.zone,row.layer]));
}
export async function loadMap(db:Db) {applyLayers(await publishedLayers(db));}

const number={type:'number',minimum:-200,maximum:200}, size={type:'number',minimum:.25,maximum:120}, name={type:'string',maxLength:40};
const object=(properties:Record<string,object>,optional:string[]=[])=>({type:'object',additionalProperties:false,required:Object.keys(properties).filter(key=>!optional.includes(key)),properties});
const layerSchema=object({
  add:{type:'array',maxItems:200,items:object({kind:{type:'string',maxLength:20},x:number,z:number,w:size,d:size,h:{type:'number',minimum:0,maximum:40},face:{enum:[0,1,2,3]},name,room:{type:'string',maxLength:20}},['name','room'])},
  hide:{type:'array',maxItems:300,items:{type:'string',maxLength:60}},
  roads:{type:'array',maxItems:40,items:object({x:number,z:number,length:size,width:{type:'number',minimum:2,maximum:10},along:{enum:['x','z']}})},
  points:{type:'array',maxItems:60,items:object({kind:{enum:Object.keys(mapPointKinds)},x:number,z:number,spot:{enum:Object.keys(jobSpots)},name},['spot','name'])},
});
type Command={kind:'save';layer:MapLayer}|{kind:'publish';layer:MapLayer}|{kind:'restore';version:number};
const body={oneOf:[
  object({kind:{const:'save'},layer:layerSchema}),object({kind:{const:'publish'},layer:layerSchema}),object({kind:{const:'restore'},version:{type:'integer',minimum:0}}),
]};

export function registerMap(api:FastifyInstance,db:Pool,identity:(request:FastifyRequest)=>Promise<{id:string}|undefined>) {
  const manager=managers(db,identity);
  // What every client lays over its own copy of the map.
  api.get('/map',async():Promise<Layers>=>publishedLayers(db));

  const state=async(zone:string)=>{
    const {rows:[draft]}=await db.query<{layer:MapLayer}>('SELECT layer FROM map_drafts WHERE zone=$1',[zone]);
    const {rows:versions}=await db.query<{version:number;at:string;by:string|null}>(
      `SELECT v.version,to_char(v.published_at,'YYYY-MM-DD HH24:MI') AS at,u.email AS by FROM map_versions v LEFT JOIN users u ON u.id=v.published_by WHERE v.zone=$1 ORDER BY v.version DESC LIMIT 30`,[zone]);
    const published=(await publishedLayers(db))[zone as HoodZone]??emptyLayer();
    return {published,draft:draft?.layer??null,versions};
  };
  api.get<{Params:{zone:string}}>('/panel/map/:zone',async(request,reply)=>{
    const zone=request.params.zone;
    return Object.hasOwn(specOf,zone)&&await manager(request,'map')?state(zone):reply.code(404).send({code:'NOT_FOUND'});
  });

  api.post<{Params:{zone:string};Body:Command}>('/panel/map/:zone',{bodyLimit:262_144,schema:{body}},async(request,reply)=>{
    const zone=request.params.zone as HoodZone, me=Object.hasOwn(specOf,zone)?await manager(request,'map',true):undefined;
    if(!me) return reply.code(404).send({code:'NOT_FOUND'});
    const command=request.body;
    if(command.kind==='save') {
      await db.query('INSERT INTO map_drafts(zone,layer) VALUES ($1,$2) ON CONFLICT (zone) DO UPDATE SET layer=EXCLUDED.layer,updated_at=clock_timestamp()',[zone,JSON.stringify(command.layer)]);
      return state(zone);
    }
    let layer:MapLayer;
    if(command.kind==='publish') layer=command.layer;
    else if(command.version===0) layer=emptyLayer();
    else {
      const {rows:[old]}=await db.query<{layer:MapLayer}>('SELECT layer FROM map_versions WHERE zone=$1 AND version=$2',[zone,command.version]);
      if(!old) return reply.code(404).send({code:'NOT_FOUND'});
      layer=old.layer;
    }
    const problems=layerProblems(zone,layer);
    // A plot somebody owns or builds on may not vanish or move from under them. Added plots are numbered after the code's.
    if(!problems.length&&specOf[zone].growth) {
      const plots=(from:MapLayer|undefined)=>(from?.add??[]).filter(item=>item.kind==='lot');
      const now=plots((await publishedLayers(db))[zone]), next=plots(layer), fixed=lotsOf(zone).length-now.length;
      const {rows:used}=await db.query<{id:string}>('SELECT id FROM properties WHERE id LIKE $1',[`${zone}:land:%`]);
      const lost=used.some(row=>{const n=Number(row.id.split(':')[2])-fixed-1;return n>=0&&JSON.stringify(now[n])!==JSON.stringify(next[n]);});
      if(lost) problems.push('Kullanılan bir arsa kaldırılamaz ya da taşınamaz.');
    }
    if(problems.length) return reply.code(409).send({code:'MAP_INVALID',problems});
    await transaction(db,async client=>{
      await client.query("SELECT pg_advisory_xact_lock(hashtext('map:'||$1))",[zone]);
      const {rows:[next]}=await client.query<{v:number}>(`INSERT INTO map_versions(zone,version,layer,published_by)
        SELECT $1,coalesce(max(version),0)+1,$2,$3 FROM map_versions WHERE zone=$1 RETURNING version AS v`,[zone,JSON.stringify(layer),me.id]);
      await client.query('DELETE FROM map_drafts WHERE zone=$1',[zone]);
      await audit(client,me.id,'map_publish',{zone,version:next!.v,added:layer.add.length,hidden:layer.hide.length});
    });
    await loadMap(db);
    // Whoever was left where something now stands is put beside it.
    const {rows:parked}=await db.query<{id:string;x:number;z:number}>('SELECT character_id AS id,x,z FROM character_positions WHERE zone=$1',[zone]);
    for(const at of parked) if(!walkable(zone,at)) {
      const free=nearestWalkable(zone,at);
      await db.query('UPDATE character_positions SET x=$2,z=$3 WHERE character_id=$1',[at.id,free.x,free.z]);
    }
    return state(zone);
  });
}
