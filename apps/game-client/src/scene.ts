import * as T from 'three';
import {currentGraphics,presetOf,watchGraphics} from './graphics';
import {nearestFree, createPhysics, driveStep, type Body, type Drive, distance, findPath, initPhysics} from '@life/game-engine';
import {isHome,pieceRect,seatNear,errandsOf,npcRules,pickErrand,wanderPoints,lineClear,type Errand,lotsOf,workRooms,activityAt,activitySpots,buildings,doors,doorsOf,fountain,gatesOf,hood,hoodOf,isOutdoor,zoneIds,hops,offsetOf,passage,patrols,plotEdge,portals,spawn,specOf,stationOf,travelRules} from '@life/world-system';
import {workRoom} from './art/workrooms';
import {play,setSoundWorld,weather} from './sound';
import {driveModels,handlingOf,type DriveModelId,professions,uniforms,campuses,brand,rules,strideSpeed,topColor,type Gesture,type Prop} from '@life/game-config';
import type {ActivityKind,HoodZone,PlaceActivity,Passage,RoomZone,WorkZone,Point,Zone} from '@life/shared';
import {adults,eyeHeight,humanReady,person,residents,type Pose} from './art/character';
import {showWorld} from './art/character-q';
import {district} from './art/district';
import {setPhotoNight} from './art/photo-props';
import {barberQ,classFurniture,homeQ,lodgingQ,marketQ,officeQ,type RoomLook} from './art/rooms-q';
import {neighbourhood} from './art/city/hood';
import {overview} from './art/city/overview';
import {classroom,restPoses,type Room} from './art/interiors';
import {freeSigns,solidMaterial,shadeOff,world as shading} from './art/kit';
import {traffic} from './art/traffic';
import {crane} from './art/crane';
import {municipalImprovements} from './art/city/municipal';
import {plotSolids,plotsGroup} from './art/city/plots';
import {cargoCrate,driveable,motorcycle,type Driveable} from './art/vehicles';
import type {Controls, SceneState} from './scene-state';

const birdWing=new T.BufferGeometry();
birdWing.setAttribute('position',new T.Float32BufferAttribute([0,0,.08,0,0,-.07,.36,.05,-.05],3));birdWing.computeVertexNormals();
const birdMaterial=new T.MeshBasicMaterial({color:0xf2f1ea,side:T.DoubleSide});

/** A character in their own clothes, or in the uniform of the duty they are on. */
function inClothes(outfit:string|undefined,color:number,look?:Record<string,string>) {
  const uniform=outfit?.startsWith('uniform:')?uniforms[outfit.slice(8)]:undefined;
  return uniform?person(uniform.top,false,look,{bottom:uniform.bottom,shoes:uniform.shoes,role:uniform.role}):person(color,false,look);
}

export async function mountScene(host:HTMLElement, controls:Controls, update:(state:SceneState)=>void, signal:AbortSignal, avatarColor:number, start?:{zone:Zone;x:number;z:number;origin?:HoodZone;place?:string}, look?:Record<string,string>) {
  await initPhysics();
  if(signal.aborted) return;
  let graphics=currentGraphics(), preset=presetOf(graphics);
  const renderer=new T.WebGLRenderer({antialias:preset.antialias,stencil:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  let ratio=Math.min(devicePixelRatio,preset.maxRatio);
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.domElement.setAttribute('aria-label','Üç boyutlu oyun dünyası');
  host.append(renderer.domElement);
  const scene=new T.Scene();
  const background=scene.background=new T.Color(0x9fb6a4);
  // Glass, water and metal reflect a small generated sky.
  const skyScene=new T.Scene();
  skyScene.add(new T.Mesh(new T.SphereGeometry(10,24,16),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;void main(){vec3 c=mix(vec3(.46,.5,.42),vec3(.78,.88,.95),smoothstep(-.1,.15,d.y));c=mix(c,vec3(.3,.55,.85),smoothstep(.1,.8,d.y));c+=vec3(1.4,1.1,.7)*smoothstep(.97,1.,dot(normalize(d),normalize(vec3(-.5,.6,.5))));gl_FragColor=vec4(c,1.);}'})));
  const pmrem=new T.PMREMGenerator(renderer);
  const skyMap=pmrem.fromScene(skyScene,.03);
  scene.environment=skyMap.texture;
  const hemi=new T.HemisphereLight(0xeef0e6,0xa38a66,1.2);
  scene.add(hemi);
  const sun=new T.DirectionalLight(0xfff0d6,2.6);
  let shadowSize=preset.shadowSize;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:110});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.05;sun.shadow.bias=-.0004;sun.shadow.radius=2.4;
  sun.castShadow=true;
  scene.add(sun,sun.target);
  const camera=new T.OrthographicCamera(-15,15,10,-10,.1,6000);
  const mine=()=>inClothes(controls.uniform?'uniform:'+controls.uniform:undefined,avatarColor,look);
  let avatar=mine(), worn=controls.uniform;
  // §30: where a building (or anything) stands between the camera and the player, the hidden part of the character is
  // drawn as a flat silhouette on top. The copies share the body's geometry and skeleton, so they move with it; they only
  // pass the depth test where something nearer already covers the character.
  const ghostMaterial=new T.MeshBasicMaterial({color:0x2fd0b4,transparent:true,opacity:.6,depthWrite:false,depthFunc:T.GreaterDepth,
    // Only where none of the character itself is visible: the body marks its visible pixels in the stencil buffer, so
    // hair over the head or a jacket over the arm never counts as a cover.
    stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc});
  const ghosted=new WeakSet<T.Object3D>(), staged=new WeakSet<T.Object3D>();
  function ghost(group:T.Object3D) {
    const bodies:T.SkinnedMesh[]=[];
    group.traverse(o=>{
      const mesh=o as T.Mesh;
      if(mesh.isMesh&&mesh.name!=='ghost'&&!staged.has(mesh)) {
        staged.add(mesh);
        // Own copies of the materials: loaded models share them with the buildings of the city, and a shared material that
        // writes the stencil buffer would make every roof mark the character's pixels as visible.
        const own=(m:T.Material)=>{const c=m.clone();c.stencilWrite=true;c.stencilRef=1;c.stencilZPass=T.ReplaceStencilOp;return c;};
        mesh.material=Array.isArray(mesh.material)?mesh.material.map(own):own(mesh.material);
        // Drawn after every other opaque object, so a building drawn later cannot leave the body's mark under its roof.
        mesh.renderOrder=5;
      }
      const m=o as T.SkinnedMesh;
      if(m.isSkinnedMesh&&m.visible&&!ghosted.has(m)&&m.name!=='ghost') bodies.push(m);});
    for(const body of bodies) {
      ghosted.add(body);
      const copy=new T.SkinnedMesh(body.geometry,ghostMaterial);
      copy.name='ghost';copy.bind(body.skeleton,body.bindMatrix);copy.frustumCulled=false;copy.renderOrder=10;
      copy.position.copy(body.position);copy.quaternion.copy(body.quaternion);copy.scale.copy(body.scale);
      body.parent!.add(copy);
    }
  }
  // Rooms are built when someone first walks in.
  // Phase 3: every neighbourhood dresses its shops in its own kind and colour (see rooms-q.ts).
  const lookOf=(from:HoodZone):RoomLook=>{
    if(from==='district') return {style:0,tint:0,place:'Çınar'};
    const h=hood(from), n=h.col*5+h.row*3+1;
    return {style:n,tint:n*3+h.row,place:h.name};
  };
  // §31: a home's style comes from its property id, so the same flat always looks the same and neighbours differ.
  const homeLook=(id:string):RoomLook=>{
    let n=7;for(const c of id) n=(n*31+c.charCodeAt(0))>>>0;
    return {style:n%3,tint:(n>>>3)%8,place:''};
  };
  const campus=(kind:'school'|'university'|'police'|'jobs',look:RoomLook)=>classroom(kind,(k,seat,trim)=>classFurniture(k,kind,seat,trim,look),look.place);
  const makers:Partial<Record<Zone,(look:RoomLook)=>Room>>={market:marketQ,barber:barberQ,office:officeQ,lodging:lodgingQ,
    school:l=>campus('school',l),university:l=>campus('university',l),police:l=>campus('police',l),jobs:l=>campus('jobs',l)};
  const rooms=new Map<string,Room>();
  // §31: a home is drawn again whenever its furniture, wall or floor changes (homeDrawn is that version).
  const homeNow=()=>controls.home&&controls.home.id===place?controls.home:undefined;
  let homeDrawn='';
  const roomKey=(name:Zone)=>name.startsWith('w_')?name:isHome(name)?name+'|'+place+'|'+homeDrawn:name+'|'+origin;
  function roomFor(name:Zone) {
    if(isOutdoor(name)) return undefined;
    let room=rooms.get(roomKey(name));
    if(!room) {
      rooms.set(roomKey(name),room=name.startsWith('w_')?workRoom(name as WorkZone):isHome(name)?homeQ(name,homeLook(place),homeNow()):makers[name]!(lookOf(origin)));
      scene.add(room.group);
      if(name==='barber') {
        const guest=person(0x77958d,true,residents[3].look);
        guest.group.position.set(-2.35,.3,-1.2);guest.animate(0,{pose:'rest'});guest.group.rotation.y=Math.PI;
        for(let i=1;i<40;i++) guest.animate(i*.1,{pose:'rest'});
        room.group.add(guest.group);
      }
      if(name==='market'||name==='office') {
        const clerk=person(name==='market'?0x2b8a67:0x3a5068,true,residents[name==='market'?2:5].look,name==='office'?{role:'office'}:{});
        clerk.group.position.set(name==='market'?4:-3,0,name==='market'?2.1:-.35);clerk.group.rotation.y=name==='market'?0:Math.PI;
        for(let i=1;i<40;i++) clerk.animate(i*.1,{pose:name==='market'?'none':'rest'});
        room.group.add(clerk.group);
      }
      if(name.startsWith('w_')) {
        const post=Object.values(professions).find(p=>'w_'+p.workplace===name&&p.entry==='open'), edge=workRooms[name as WorkZone].edge;
        const index=Object.keys(workRooms).indexOf(name);
        const staff=adults(), worker=inClothes(post&&'uniform:'+post.uniform,0x3a5068,staff[index%staff.length]!.look);
        worker.group.position.set(6,0,edge.z-2);worker.group.rotation.y=-Math.PI/2;
        for(let i=1;i<20;i++) worker.animate(i*.1,{pose:'read',prop:'paper'});
        room.group.add(worker.group);
      }
      if(name in campuses) {
        const index=['school','university','police','jobs'].indexOf(name);
        const teacher=person([0x9a5b3c,0x5b4a7d,0x24446e,0x2b6f5a][index],true,residents[index+1].look);
        teacher.group.position.set(-1.8,0,-3.1);for(let i=1;i<20;i++) teacher.animate(i*.1,{pose:'talk'});
        room.group.add(teacher.group);
      }
      for(const [kind,spot] of Object.entries(activitySpots)) if(spot.zone===name) ring(room.group,kind,spot,.05);
    }
    return room;
  }
  function ring(parent:T.Object3D,kind:string,spot:Point,y:number) {
    const mesh=new T.Mesh(ringShape,kind==='social'?socialRing:needRing);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(spot.x,y,spot.z);parent.add(mesh);
  }
  const ringShape=new T.RingGeometry(.5,.58,32);
  const needRing=new T.MeshBasicMaterial({color:0x8fe3f0,transparent:true,opacity:.7,depthWrite:false});
  const socialRing=new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.7,depthWrite:false});
  function portrait() {
    const size=128, stage=new T.Scene(), eye=new T.PerspectiveCamera(22,1,.1,10), target=new T.WebGLRenderTarget(size,size,{samples:4,colorSpace:T.SRGBColorSpace});
    const model=person(avatarColor,false,look), key=new T.DirectionalLight(0xfff0dc,2.6);
    key.position.set(-2,3,4);stage.add(model.group,key,new T.HemisphereLight(0xffffff,0xa08f7c,1.7));
    model.group.rotation.y=.3;model.animate(1,{blink:false});
    const tall=model.group.scale.y, at=eyeHeight(look??{})*tall;eye.position.set(0,at+.03,1.55);eye.lookAt(0,at-.04,0);
    renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(stage,eye);
    const raw=new Uint8Array(size*size*4);renderer.readRenderTargetPixels(target,0,0,size,size,raw);
    renderer.setRenderTarget(null);
    const canvas2d=document.createElement('canvas');canvas2d.width=canvas2d.height=size;
    const picture=new ImageData(size,size);
    // Rows come bottom-up.
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) for(let c=0;c<4;c++) {
      const value=raw[((size-1-y)*size+x)*4+c];
      picture.data[(y*size+x)*4+c]=value;
    }
    canvas2d.getContext('2d')!.putImageData(picture,0,0);
    controls.onPortrait?.(canvas2d.toDataURL());
    model.dispose();target.dispose();
  }
  // The portrait waits for the skin and hair atlases.
  let disposed=false, rendered=0;
  void humanReady().then(()=>{if(!disposed) portrait();});
  const bike=motorcycle();
  const crate=cargoCrate();
  crate.position.set(0,1.05,.42);
  avatar.group.add(bike.group,crate);
  // Fountain drops, birds and shower water share one small particle mesh.
  const dropMaterial=new T.MeshBasicMaterial({color:0xd9f3fa,transparent:true,opacity:.75});
  const drops=new T.InstancedMesh(new T.SphereGeometry(.045,6,5),dropMaterial,72);
  drops.frustumCulled=false;scene.add(drops);
  const badge=document.createElement('div');
  badge.className='avatar-tag'; badge.textContent='SEN';
  host.append(badge);
  // Far characters are not animated; the camera cannot see them.
  const near=(object:T.Object3D)=>Math.abs(object.position.x-focus.x)+Math.abs(object.position.z-focus.z)<46;
  type View={model:ReturnType<typeof person>;label:HTMLElement;x:number;z:number;zone:Zone;outfit:string};
  const views=new Map<string,View>();
  /** Where a resting body lies; the corners of other neighbourhoods copy the one in Çınar. */
  function poseOf(kind:ActivityKind,at:Zone,near:Point):{x:number;y:number;z:number;ry:number}|undefined {
    // §31: a seated body takes the seat nearest to where the character stands.
    if(kind==='sit') {
      const seat=seatNear(at,near,isHome(at)?homeNow()?.pieces:[]);
      return seat&&{x:seat.at.x,y:.02,z:seat.at.z,ry:seat.ry};
    }
    const pose=restPoses[kind], base=activitySpots[kind], spot=activityAt(kind,at)??base;
    return {...pose,x:pose.x+spot.x-base.x,z:pose.z+spot.z-base.z};
  }
  function syncRemotes(dt:number,time:number) {
    const remotes=controls.remotes;
    let here=0;
    for(const [id,view] of views) if(!remotes?.has(id)) {view.model.dispose();view.label.remove();views.delete(id);}
    for(const remote of remotes?.values()??[]) {
      let view=views.get(remote.id);
      if(view&&view.outfit!==remote.outfit) {view.model.dispose();view.label.remove();views.delete(remote.id);view=undefined;}
      if(!view) {
        const model=inClothes(remote.outfit,topColor(remote.outfit),remote.appearance?JSON.parse(remote.appearance):undefined);
        const label=document.createElement('div');
        label.className='remote-tag';label.textContent=remote.name;host.append(label);
        scene.add(model.group);
        view={model,label,x:remote.x,z:remote.z,zone:remote.zone,outfit:remote.outfit};
        views.set(remote.id,view);
      }
      const jump=view.zone!==remote.zone||Math.hypot(remote.x-view.x,remote.z-view.z)>6;
      const before={x:view.x,z:view.z};
      if(jump) {view.x=remote.x;view.z=remote.z;view.zone=remote.zone;}
      else {const k=1-Math.exp(-dt*9);view.x+=(remote.x-view.x)*k;view.z+=(remote.z-view.z)*k;}
      const step=Math.hypot(view.x-before.x,view.z-before.z);
      if(step>.003) view.model.group.rotation.y=Math.atan2(view.x-before.x,view.z-before.z);
      const [gesture,prop]=remote.gesture?.split(':')??[];
      const lesson=remote.activity==='lesson'&&remote.zone in campuses;
      const doing=remote.activity&&remote.activity!=='lesson'?poseOf(remote.activity as ActivityKind,remote.zone,remote):undefined;
      if(doing&&step<.003) {view.model.group.position.set(doing.x,doing.y,doing.z);view.model.group.rotation.y=doing.ry;}
      else if(lesson&&step<.003) {view.model.group.position.set(view.x,.02,view.z);view.model.group.rotation.y=Math.PI;}
      else view.model.group.position.set(view.x,floorOf(remote.zone),view.z);
      const ride=remote.vehicle?controls.vehicles?.get(remote.vehicle):undefined, shown=ride&&fleet.get(ride.id);
      const openRide=ride&&'open' in driveModels[ride.model as DriveModelId];
      // A passenger on two wheels sits behind the driver.
      if(shown) {const back=ride!.driver===remote.id?0:.55;view.x=shown.x-Math.cos(shown.h)*back;view.z=shown.z+Math.sin(shown.h)*back;view.model.group.position.set(view.x,.06,view.z);view.model.group.rotation.y=shown.h+Math.PI/2;}
      view.model.group.visible=remote.zone===zone&&(!ride||Boolean(openRide));
      view.model.animate(time+view.x,{speed:jump||dt<=0||ride?0:step/dt,riding:Boolean(openRide),pose:doing?(remote.activity==='sit'?'rest':remote.activity as Pose):lesson?'rest':gesture?gesture as Gesture:'none',prop:prop as Prop|undefined});
      if(remote.zone===zone) here++;
    }
    return here;
  }
  // Vehicles in the streets: the one being driven follows the local simulation, the others glide to what the room says.
  const fleet=new Map<string,{look:Driveable;zone:Zone;x:number;z:number;h:number}>();
  const bodyOf=(v:{model:string;x:number;z:number;h:number}):Body=>{const {length,width}=driveModels[v.model as DriveModelId];return {x:v.x,z:v.z,h:v.h,length,width};};
  const blockers=(except:string)=>[...controls.vehicles?.values()??[]].filter(v=>v.id!==except&&v.zone===zone).map(bodyOf);
  function syncFleet(dt:number) {
    const list=controls.vehicles;
    for(const [id,item] of fleet) if(!list?.has(id)) {item.look.dispose();fleet.delete(id);}
    for(const vehicle of list?.values()??[]) {
      let item=fleet.get(vehicle.id);
      if(!item) {item={look:driveable(vehicle.model as DriveModelId),zone:vehicle.zone,x:vehicle.x,z:vehicle.z,h:vehicle.h};fleet.set(vehicle.id,item);scene.add(item.look.group);}
      const own=controls.driving?.id===vehicle.id?controls.driving:undefined, before={x:item.x,z:item.z};
      if(own) Object.assign(item,{x:own.x,z:own.z,h:own.h});
      else {
        const far=vehicle.zone!==item.zone||Math.hypot(vehicle.x-item.x,vehicle.z-item.z)>8, k=far?1:1-Math.exp(-dt*9), turn=vehicle.h-item.h;
        item.x+=(vehicle.x-item.x)*k;item.z+=(vehicle.z-item.z)*k;item.h+=Math.atan2(Math.sin(turn),Math.cos(turn))*k;
      }
      item.zone=vehicle.zone;item.look.group.visible=own?isOutdoor(zone):item.zone===zone;
      item.look.group.position.set(item.x,.06,item.z);item.look.group.rotation.y=item.h;
      item.look.roll(Math.hypot(item.x-before.x,item.z-before.z)*(vehicle.v<0?-1:1));
    }
  }
  const marker=new T.Mesh(new T.RingGeometry(.29,.38,24),new T.MeshBasicMaterial({color:0xeafdc6,side:T.DoubleSide}));
  const doorMarker=new T.Mesh(new T.RingGeometry(.54,.62,32),new T.MeshBasicMaterial({color:0xe9febb,side:T.DoubleSide,transparent:true}));
  doorMarker.rotation.x=-Math.PI/2;
  const courierMarker=new T.Mesh(new T.RingGeometry(.75,.94,32),
    new T.MeshBasicMaterial({color:0xe9a653,side:T.DoubleSide,transparent:true}));
  courierMarker.rotation.x=-Math.PI/2;
  courierMarker.visible=false;
  marker.rotation.x=-Math.PI/2; marker.visible=false;
  scene.add(avatar.group,marker,doorMarker,courierMarker);
  let zone:Zone=start?.zone??'district', origin:HoodZone=start?.origin??(isOutdoor(zone)?zone:'district');
  /** §31: the property whose home the character is in; its copy of the plan is drawn. */
  let place=start?.place??'';
  /** The streets of one neighbourhood with everything that lives in them. Only one is kept at a time. */
  function streets(id:HoodZone) {
    const own=id==='district', plan=own?undefined:hood(id), drawn=own?{...district(),tick:undefined}:neighbourhood(id), group=drawn.group;
    const cars=traffic(plan), tower=own?crane():undefined;
    group.add(cars.group);if(tower) group.add(tower.group);
    const glow=group.getObjectByName('glow') as T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>;
    const birds=Array.from({length:7},(_,i)=>{
      const bird=new T.Group();
      for(const s of [-1,1]) {const wing=new T.Mesh(birdWing,birdMaterial);wing.scale.x=s;bird.add(wing);}
      group.add(bird);return {bird,phase:i*2.1,r:9+i*2.6,h:11+(i%3)*1.6};
    });
    const shift=plan?plan.col*3+plan.row*5:0;
    // NPCs run errands: they walk the streets to a door, go in for a while and come out again, or stop at a bench, the
    // square or the station. Paths come from the same navigation as the player, at most one new path per frame.
    const errands=errandsOf(id);
    let pathBudget=0;
    const npcs=(plan?.walks??patrols).map((path,index)=>{
      const who=residents[((index+shift)%residents.length+residents.length)%residents.length], model=person(who.top,true,who.look,who.extra);
      const label=document.createElement('div');
      label.className='npc-tag';label.textContent='NPC';host.append(label);group.add(model.group);
      const from=path[0], to=path[1], lead=plan?(index*.37)%1:(index*.23)%1, seed=index*17+shift*5+3;
      let position={x:from.x+(to.x-from.x)*lead,z:from.z+(to.z-from.z)*lead}, n=0, route:Point[]=[], errand:Errand|undefined, until=0;
      let mode:'choose'|'walk'|'inside'|'stay'='choose';
      const speed=1.5+index%10*.13;
      const npc={model,label,who,room:undefined as RoomZone|undefined,tick(dt:number,time:number) {
        if(mode==='choose') {
          if(pathBudget<=0) return;
          pathBudget--;
          errand=pickErrand(errands,seed,n++,position);
          route=errand?findPath(id,position,errand.at):[];
          if(route.length) mode='walk';
        } else if(mode==='walk') {
          const next=route[0], remaining=distance(position,next), pace=Math.min(remaining,dt*speed);
          if(remaining>.02) {
            position={x:position.x+(next.x-position.x)*pace/remaining,z:position.z+(next.z-position.z)*pace/remaining};
            const turn=Math.atan2(next.x-position.x,next.z-position.z)-model.group.rotation.y;
            model.group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*10);
          } else route.shift();
          if(!route.length) {
            const [a,b]=errand?.kind==='door'?npcRules.insideSeconds:npcRules.staySeconds;
            until=time+a+((seed+n*7)%10)/10*(b-a);
            mode=errand?.kind==='door'?'inside':'stay';
            if(errand?.kind==='door') {npc.room=errand.room;model.group.visible=false;}
          }
          if(near(model.group)) model.animate(time+index,{speed:1.9});
        } else if(time>=until) {
          npc.room=undefined;model.group.visible=true;mode='choose';
        } else if(mode==='stay'&&near(model.group)&&errand?.kind==='stay') model.animate(time+index,{pose:errand.pose==='none'?'none':errand.pose});
        model.group.position.set(position.x,.06,position.z);
      }};
      model.group.position.set(position.x,.06,position.z);
      return npc;
    });
    // §18 building plots: redrawn when the server reports another stage.
    const lots=lotsOf(id), plotKey=()=>controls.plots?.hood===id?JSON.stringify(controls.plots.list):'';
    let plotsDrawn=plotKey(), plotted=plotsGroup(lots,controls.plots?.hood===id?controls.plots.list:[]);
    group.add(plotted);
    // Two workers in hard hats keep every active site busy; real players work alongside them.
    const helmet=uniforms.helmet;
    let workers:{model:ReturnType<typeof person>;phase:number}[]=[];
    const staff=()=>{
      for(const {model} of workers) model.dispose();
      workers=[];
      for(const plot of controls.plots?.hood===id?controls.plots.list:[]) {
        const lot=lots.find(item=>item.id===plot.id);
        if(!lot||plot.status!=='active') continue;
        for(const side of [-1,1]) {
          const model=person(helmet.top,true,{},{bottom:helmet.bottom,shoes:helmet.shoes,role:helmet.role});
          model.group.position.set(lot.x+side*lot.w/4,0,lot.z+lot.d/2-.9);model.group.rotation.y=Math.PI+side*.3;
          group.add(model.group);workers.push({model,phase:side+lot.n});
        }
      }
    };
    staff();
    const replot=()=>{
      const key=plotKey();
      if(key===plotsDrawn) return;
      plotsDrawn=key;
      plotted.removeFromParent();plotted.traverse(node=>{if(node instanceof T.Mesh) node.geometry.dispose();});
      plotted=plotsGroup(lots,controls.plots!.list);group.add(plotted);
      staff();
    };
    let improvementList=controls.improvements?.hood===id?controls.improvements.list:[];
    let improvements=municipalImprovements(id,improvementList);
    group.add(improvements);
    const updateImprovements=()=>{
      const next=controls.improvements;
      if(next?.hood!==id||next.list===improvementList) return;
      const changed=next.list.join()!==improvementList.join();
      improvementList=next.list;
      if(!changed) return;
      improvements.removeFromParent();
      improvements.traverse(node=>{if(node instanceof T.Mesh) node.geometry.dispose();});
      improvements=municipalImprovements(id,improvementList);
      group.add(improvements);
    };
    for(const {at} of doorsOf(id)) {const mark=doorMarker.clone();mark.position.set(at.x,.132,at.z);group.add(mark);}
    for(const at of [stationOf(id),...gatesOf(id).map(gate=>gate.at)]) {const mark=doorMarker.clone();mark.scale.setScalar(1.8);mark.position.set(at.x,.132,at.z);group.add(mark);}
    for(const kind of Object.keys(activitySpots) as PlaceActivity[]) {const spot=activityAt(kind,id);if(spot) ring(group,kind,spot,.14);}
    const volumes=(plan?plan.items.filter(item=>!item.flat&&item.h>2):buildings).map(b=>new T.Box3(
      new T.Vector3(b.x-b.w/2,0,b.z-b.d/2),new T.Vector3(b.x+b.w/2,b.h+.3,b.z+b.d/2)));
    scene.add(group);
    return {id,group,shade:drawn.shade,glow,npcs,cars,volumes,
      solids:()=>plotSolids(lots,controls.plots?.hood===id?controls.plots.list:[]),
      /** NPCs keep running their errands while the player is indoors, so people walk in and out of the room. */
      people(dt:number,time:number) {pathBudget=1;for(const npc of npcs) npc.tick(dt,time);},
      tick(dt:number,time:number) {
        pathBudget=1;
        for(const npc of npcs) npc.tick(dt,time);
        replot();
        updateImprovements();
        for(const {model,phase} of workers) if(near(model.group)) model.animate(time+phase,{pose:'work'});
        tower?.tick(time);drawn.tick?.(time,dt);
        for(const {bird,phase,r,h} of birds) {
          const a=time*.22+phase;bird.position.set(Math.cos(a)*r*1.6,h,Math.sin(a)*r);bird.rotation.y=-a;
          const flap=Math.sin(time*9+phase)*.5;bird.children[0].rotation.z=-flap;bird.children[1].rotation.z=flap;
        }
      },
      dispose() {
        for(const {model,label} of npcs) {model.dispose();label.remove();}
        for(const {model} of workers) model.dispose();
        group.removeFromParent();
        group.traverse(node=>{if(node instanceof T.Mesh&&node.geometry!==birdWing&&node.geometry!==ringShape&&node.geometry!==doorMarker.geometry) node.geometry.dispose();});
        freeSigns(group);glow.material.map?.dispose();glow.material.dispose();drawn.shade.dispose();
      }};
  }
  let town:ReturnType<typeof streets>;
  /** §27: the neighbourhood across the nearest border, drawn in full (no people or cars) while the player is close to it. */
  let nextDoor:{id:HoodZone;group:T.Group;shade:{dispose():void}}|undefined;
  const preloadReach=15;
  let probeAt:Point|undefined;
  function dropAhead() {
    if(!nextDoor) return;
    nextDoor.group.removeFromParent();
    nextDoor.group.traverse(node=>{if(node instanceof T.Mesh) {node.geometry.dispose();if(node instanceof T.InstancedMesh) node.dispose();}});
    freeSigns(nextDoor.group);nextDoor.shade.dispose();nextDoor=undefined;
  }
  /** The plot beyond the border the player is within reach of, if any. */
  function beyond(here:HoodZone,at:Point):HoodZone|undefined {
    const mine=specOf[here], gaps=[[plotEdge.x-at.x,1,0],[plotEdge.x+at.x,-1,0],[plotEdge.z-at.z,0,1],[plotEdge.z+at.z,0,-1]].sort((a,b)=>a[0]-b[0]);
    const across=(dc:number,dr:number)=>zoneIds.find(item=>specOf[item].col===mine.col+dc&&specOf[item].row===mine.row+dr);
    // In a corner two borders are near: keep the one already drawn until the player moves clearly away from it,
    // so the neighbours are not rebuilt back and forth.
    const kept=gaps.find(([,dc,dr])=>nextDoor&&across(dc,dr)===nextDoor.id);
    if(kept&&kept[0]<=preloadReach+5) return nextDoor!.id;
    for(const [gap,dc,dr] of gaps) {
      if(gap>preloadReach) break;
      const id=across(dc,dr);
      if(id) return id;
    }
    return undefined;
  }
  // Development and tests only: what is drawn and how much the GPU holds (§27 memory check).
  if(import.meta.env.DEV) (window as unknown as {__lifeWorld?:unknown}).__lifeWorld={
    get zone() {return zone;},get position() {return {...position};},get nextDoor() {return nextDoor?.id;},
    memory:()=>({...renderer.info.memory}),
    /** Draw calls and triangles of the last frame, shadow passes included (§29 budget). */
    frame:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,rendered,ratio,shadow:shadowSize}),
    scene,
    /** Draws a neighbourhood's streets on their own (not added to the scene) so tests can inspect them. */
    draw:(id:HoodZone)=>(id==='district'?district():neighbourhood(id)).group,
    /** Pretend the player stands at a point for the border check (memory test); undefined gives the real position back. */
    probe(at?:Point) {probeAt=at;},
  };
  function preload(here:HoodZone,at:Point) {
    let next=isOutdoor(zone)?beyond(here,at):undefined;
    // A locked neighbour lies under clouds: nothing there would be seen, so it stays a simple shape.
    if(next&&!isOpen(next)) next=undefined;
    if(nextDoor?.id===next) return;
    dropAhead();
    if(!next) return;
    const drawn=next==='district'?district():neighbourhood(next), o=offsetOf(next), h=offsetOf(here);
    drawn.group.position.set(o.x-h.x,0,o.z-h.z);
    scene.add(drawn.group);
    nextDoor={id:next,group:drawn.group,shade:drawn.shade};
  }
  const city=overview();
  scene.add(city.group);
  const plates=new Map(zoneIds.map(id=>{
    const plate=document.createElement('div');plate.className='hood-plate';plate.hidden=true;
    plate.append(document.createElement('b'),document.createElement('small'));plate.firstElementChild!.textContent=specOf[id].name;host.append(plate);
    return [id,plate];
  }));
  const isOpen=(id:HoodZone)=>controls.hoods?.open(id)??true;
  /** 0 in the streets, 1 when the whole city is in view. */
  let far=0, least=.05, armed:HoodZone|undefined;
  const metro=(id:HoodZone)=>['Metropol','Teknopark'].includes(specOf[id].theme);
  let position=start?{x:start.x,z:start.z}:{...spawn}, route:Point[]=[], visited=false;
  const floorOf=(name:Zone)=>isOutdoor(name)?.06:.02;
  /** People inside the room the player is in: the NPCs of the street whose errand took them through its door. */
  const visitors=new Map<number,{model:ReturnType<typeof person>;label:HTMLDivElement;route:Point[];until:number;pose:Pose;index:number}>();
  let visitorRoom:Zone|undefined;
  function clearVisitors() {for(const v of visitors.values()) {v.model.dispose();v.label.remove();}visitors.clear();visitorRoom=undefined;}
  function syncVisitors(dt:number,time:number) {
    const room=roomFor(zone);
    // §31: nobody wanders into a private home.
    if(!room||!(zone in portals)||isHome(zone)) {if(visitors.size) clearVisitors();return;}
    if(visitorRoom!==zone) {clearVisitors();visitorRoom=zone;}
    const spots=wanderPoints(zone), door=portals[zone as RoomZone].spawn, inside=new Set<number>();
    town.npcs.forEach((npc,index)=>{
      if(npc.room!==zone) return;
      inside.add(index);
      if(visitors.has(index)) return;
      const model=person(npc.who.top,true,npc.who.look,npc.who.extra);
      model.group.position.set(door.x,0,door.z);room.group.add(model.group);
      const label=document.createElement('div');label.className='npc-tag';label.textContent='NPC';host.append(label);
      visitors.set(index,{model,label,route:[],until:time+1,pose:'none',index});
    });
    for(const [index,v] of visitors) {
      // Out of the door again: the street NPC has finished its errand.
      if(!inside.has(index)) {v.model.dispose();v.label.remove();visitors.delete(index);continue;}
      const at=v.model.group.position;
      if(!v.route.length&&time>=v.until) {
        const here={x:at.x,z:at.z}, options=spots.filter(p=>distance(p,here)>1.2&&lineClear(zone,here,p));
        if(options.length) v.route=[options[Math.floor((time*7+index*13))%options.length]];
        else v.until=time+2;
      }
      if(v.route.length) {
        const next=v.route[0], remaining=distance({x:at.x,z:at.z},next), pace=Math.min(remaining,dt*1.3);
        if(remaining>.03) {
          at.x+=(next.x-at.x)*pace/remaining;at.z+=(next.z-at.z)*pace/remaining;
          v.model.group.rotation.y=Math.atan2(next.x-at.x,next.z-at.z);
          v.model.animate(time+index,{speed:1.6});
        } else {v.route=[];v.until=time+3+(index%4);v.pose=index%3===0?'talk':'none';}
      } else v.model.animate(time+index,{pose:v.pose});
    }
  }
  function showZone() {
    const current=roomFor(zone), out=isOutdoor(zone);
    for(const room of rooms.values()) room.group.visible=room===current;
    if(town?.id!==origin) {town?.dispose();town=streets(origin);}
    town.group.visible=out;
    shading.uOutdoor.value=out?1:0;
    shading.uReveal.value=out?1:0;
    shading.uShade.value=out?town.shade:shadeOff;
    if(current) shading.uShadeSize.value.set(...current.size); else shading.uShadeSize.value.set(112,96);
    city.group.visible=out;
    shadowElapsed=1;
  }
  let shadowElapsed=1, aimed:number|undefined;
  showZone();
  let physics=createPhysics(zone,position), blocked='', angle=.72, targetAngle=.72, zoom=1;
  let width=1,height=1;
  // The view trails the character a little in the centre and follows closely further out.
  function followed(at:Zone,p:Point) {
    if(!isOutdoor(at)) return new T.Vector3(p.x*.4,0,p.z*.38);
    return new T.Vector3(p.x-T.MathUtils.clamp(p.x*.85,-4,4),0,p.z-T.MathUtils.clamp(p.z*.85,-3.5,3.5));
  }
  // Start framed on the character, so the picture does not drift while the player is already clicking.
  const focus=followed(zone,position), desiredFocus=new T.Vector3(), cityMiddle=new T.Vector3();
  function resize() {
    width=Math.max(1,host.clientWidth); height=Math.max(1,host.clientHeight);
    renderer.setSize(width,height);
    const view=isOutdoor(zone)?(width/height<.8?15:14.5):width/height<.8?(zone.startsWith('w_')?10.4:9.2):zone.startsWith('w_')?7.8:6.6;
    camera.top=view; camera.bottom=-view;
    camera.left=-view*width/height; camera.right=-camera.left;
    least=isOutdoor(zone)?Math.min(camera.right*2/830,view*2/600):.75;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize); observer.observe(host); resize();
  const keys=new Set<string>();
  const directions:Record<string,Point>={KeyW:{x:0,z:-1},ArrowUp:{x:0,z:-1},KeyS:{x:0,z:1},ArrowDown:{x:0,z:1},KeyA:{x:-1,z:0},ArrowLeft:{x:-1,z:0},KeyD:{x:1,z:0},ArrowRight:{x:1,z:0}};
  function keydown(e:KeyboardEvent) {
    if(e.target instanceof HTMLElement && e.target.closest('input, dialog')) return;
    if(e.code in directions) e.preventDefault();
    keys.add(e.code);
    if(e.code==='KeyE'&&!e.repeat&&!controls.onAct?.()) controls.interact=true;
    if(e.code==='KeyR'&&!e.repeat) controls.rotate=true;
  }
  const keyup=(e:KeyboardEvent)=>keys.delete(e.code);
  const blur=()=>{keys.clear(); controls.direction={x:0,z:0}; controls.sprint=false;};
  window.addEventListener('keydown',keydown,{signal});
  window.addEventListener('keyup',keyup,{signal});
  window.addEventListener('blur',blur,{signal});
  const canvas=renderer.domElement;
  const ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0);
  const touches=new Map<number,T.Vector2>();
  let pinched=false, dragged=false, turning:number|undefined;
  // Mouse look-around: dragging moves the camera over the map, the character stays where it is.
  const pan=new T.Vector3(), dragFrom=new T.Vector2(), groundA=new T.Vector3(), groundB=new T.Vector3();
  function groundAt(x:number,y:number,out:T.Vector3) {
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((x-rect.left)/width*2-1,1-(y-rect.top)/height*2),camera);
    return ray.ray.intersectPlane(ground,out);
  }
  function separation() {
    const [a,b]=touches.values();
    return a&&b?a.distanceTo(b):0;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button===2) {turning=e.clientX;canvas.setPointerCapture(e.pointerId);return;}
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    if(!touches.size) {dragged=false;dragFrom.set(e.clientX,e.clientY);}
    touches.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
    pinched ||= touches.size>1;
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    if(turning!==undefined) {targetAngle-=(e.clientX-turning)*.006;turning=e.clientX;return;}
    const point=touches.get(e.pointerId);
    if(point&&touches.size===1&&!pinched) {
      if(!dragged&&dragFrom.distanceTo(new T.Vector2(e.clientX,e.clientY))<6) return;
      dragged=true;
      if(groundAt(point.x,point.y,groundA)&&groundAt(e.clientX,e.clientY,groundB)) pan.add(groundA.sub(groundB).setY(0));
      point.set(e.clientX,e.clientY);
      return;
    }
    if(!point||touches.size!==2) return;
    const before=separation(); point.set(e.clientX,e.clientY);
    controls.zoom+=(separation()-before)*.004;
  },{signal});
  canvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);if(!touches.size) pinched=false;},{signal});
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
  canvas.addEventListener('pointerup',e=>{
    if(e.button===2) {turning=undefined;return;}
    if(!touches.delete(e.pointerId)) return;
    if(pinched) { if(!touches.size) pinched=false; return; }
    if(dragged) {dragged=false;return;}
    pan.set(0,0,0);
    const rect=canvas.getBoundingClientRect(), hit=new T.Vector3();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/width*2-1,1-(e.clientY-rect.top)/height*2),camera);
    if(!ray.ray.intersectPlane(ground,hit)) return;
    controls.onManual?.();
    if(controls.driving) return;
    const place=isOutdoor(zone)?city.at(zone,hit.x,hit.z):undefined;
    if(isOutdoor(zone)&&place?.hood!==zone) {if(place) controls.onHood?.(place.hood,place);return;}
    // From high up nobody hits a free spot exactly.
    const goal=far>.1?nearestFree(zone,hit):hit;
    route=findPath(zone,position,goal);
    marker.visible=route.length>0;
    marker.position.set(goal.x,.115,goal.z);
  },{signal});
  canvas.addEventListener('wheel',e=>{e.preventDefault();controls.zoom-=e.deltaY*.0011;},{signal,passive:false});
  const projection=new T.Vector3();
  const visibilityRay=new T.Ray();
  const viewDirection=new T.Vector3();
  const rooftop=new T.Vector3();
  function visible(object:T.Object3D) {
    visibilityRay.origin.copy(object.position).y+=1.7;
    visibilityRay.direction.copy(viewDirection);
    return !town.volumes.some(box=>visibilityRay.intersectBox(box,rooftop));
  }
  function placeLabel(label:HTMLElement,object:T.Object3D,offset:number) {
    projection.copy(object.position); projection.y+=offset; projection.project(camera);
    label.style.transform=`translate(${(projection.x+1)*width/2}px,${(1-projection.y)*height/2}px) translate(-50%, -100%)`;
  }
  function nearbyPortal():RoomZone|null {
    if(!isOutdoor(zone)) return distance(position,portals[zone].inside)<=1.5?zone:null;
    let best:RoomZone|null=null, least=1.5;
    for(const {room,at} of doorsOf(zone)) {const away=distance(position,at);if(away<=least) {best=room;least=away;}}
    return best;
  }
  function interact() {
    if(controls.driving) return;
    const room=nearbyPortal();
    if(!room) return;
    const way:Passage={kind:isOutdoor(zone)?'enter':'exit',room}, before={zone,position:{...position}};
    const passed=passage({zone,origin,place,...position},way);
    if('reason' in passed) return;
    moveTo(passed.zone,passed,passed.origin);
    focus.copy(followed(zone,position));
    controls.onPortal?.(way,before,{zone,position:{...position}});
  }
  /** Free metres in front of the vehicle before the next person. */
  function clearAhead(d:Drive,length:number) {
    const fx=Math.cos(d.h),fz=-Math.sin(d.h);
    let clear=99;
    const look=(p:Point,half:number,wide:number)=>{
      const along=(p.x-d.x)*fx+(p.z-d.z)*fz,side=Math.abs((p.x-d.x)*fz-(p.z-d.z)*fx);
      if(along>0&&side<wide) clear=Math.min(clear,Math.max(0,along-length/2-half));
    };
    for(const npc of town.npcs) if(npc.model.group.visible) look(npc.model.group.position,.35,1.15);
    for(const [id,view] of views) if(view.zone===zone&&!controls.remotes?.get(id)?.vehicle) look(view,.35,1.15);
    // Street traffic does not stop the player's vehicle: it drives through other cars.
    return clear;
  }
  function moveTo(next:Zone,at:Point,from:HoodZone=origin,where=isHome(next)?place:'') {
    if(where!==place||next!==zone) homeDrawn='-';
    place=where;
    if(isOutdoor(zone)&&isOutdoor(next)&&next!==zone) {
      // On the one map the camera stays where it is; only the neighbourhood that holds the zero point changes.
      const a=offsetOf(zone),b=offsetOf(next);
      if(hops(zone,next)===1) {focus.x+=a.x-b.x;focus.z+=a.z-b.z;}
      armed=zone;
    }
    zone=next;origin=hoodOf(next,from);
    visited ||= zone==='market';
    position={...at};
    physics.dispose(); physics=createPhysics(zone,position,isHome(zone)?homeNow()?.pieces.map(pieceRect)??[]:[]); blocked='';
    showZone();
    route=[];marker.visible=false;
    resize();
  }
  controls.pose=()=>({zone,origin,position:{...position}});
  // §31: an arrow on the screen as one step along the room's grid, whichever way the camera is turned.
  controls.screenStep=(dx,dz)=>{
    const x=dx*Math.cos(angle)+dz*Math.sin(angle), z=dz*Math.cos(angle)-dx*Math.sin(angle);
    return Math.abs(x)>=Math.abs(z)?{x:Math.sign(x),z:0}:{x:0,z:Math.sign(z)};
  };
  let last=performance.now(), report=last, frames=0, frame=0, elapsed=0;
  let lastStep=controls.step;
  let accumulator=0, walking=0, slow=0, paced=0, listened=0;
  const started=last;
  const twoDigits=(value:number)=>String(value).padStart(2,'0');
  const tick=1/60;
  const matrix=new T.Matrix4();
  function splash(doing?:string) {
    const shower=doing==='shower';
    drops.visible=zone==='district'||shower;
    if(!drops.visible) return;
    for(let i=0;i<72;i++) {
      const t=(elapsed*(shower?1.7:.75)+i/72*(shower?11:1)+i*.37)%1;
      if(shower) {const a=i*2.399,r=.05+(i%9)*.018;matrix.makeScale(.55,1.6,.55).setPosition(restPoses.shower.x+Math.cos(a)*r*(1+t),2.1-t*2,restPoses.shower.z+Math.sin(a)*r*(1+t));}
      else {const a=i*.785*(1+(i%2)*.06),top=i%2,r=(top?.1:.72)+t*(top?.62:.7),y=(top?1.8:1.28)+(top?t*.9-t*t*1.4:t*.2-t*t*.95);matrix.makeScale(1,1,1).setPosition(fountain.x+Math.cos(a)*r,y,fountain.z+Math.sin(a)*r);}
      drops.setMatrixAt(i,matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  const dayFog=new T.Color(0xb8c99a), nightFog=new T.Color(0x16222e), dawn=new T.Color(0xffa869), noon=new T.Color(0xffe6c2), moon=new T.Color(0x8fb0e8);
  // The sun follows the game clock; at night a cool moon and the lamps take over.
  function light() {
    const inside=shading.uOutdoor.value<.5;
    const hour=minuteOfDay()/60, day=T.MathUtils.smoothstep(hour,5.4,7.4)*(1-T.MathUtils.smoothstep(hour,18.6,20.4));
    const low=1-T.MathUtils.smoothstep(Math.min(hour-5,21-hour),1,4.5), night=1-day;
    const arc=T.MathUtils.clamp((hour-6)/13,0,1), turn=inside?.35:-.85+arc*1.15;
    shading.uNight.value=inside?0:night;setPhotoNight(inside?0:night);
    sun.color.copy(noon).lerp(dawn,low*.55).lerp(moon,night);
    sun.intensity=(inside?1.7:T.MathUtils.lerp(.95,3.3-low*.6,day))*(inside?1:1-.3*weather());
    // A rainy spell dims the day a little (§44); it changes no rule.
    const dim=inside?1:1-.14*weather();
    hemi.intensity=(inside?1.35:T.MathUtils.lerp(.62,.72,day))*dim;
    hemi.color.setHex(0xeef0e6).lerp(moon,night*.75);
    scene.environmentIntensity=inside?.8:T.MathUtils.lerp(.2,.42,day);
    renderer.toneMappingExposure=inside?.98:T.MathUtils.lerp(1.02,.9,day);
    town.glow.material.opacity=night*.55;town.glow.visible=night>.03;
    background.copy(nightFog).lerp(dayFog,day);
    if(inside) background.setHex(0x1d262c);
    const height=inside?30:Math.max(18,34-low*14);
    // Snap the shadow camera to its own texels, so shadow edges do not swim while walking.
    const texel=52/shadowSize*4, sx=Math.round(focus.x/texel)*texel, sz=Math.round(focus.z/texel)*texel;
    sun.target.position.set(sx,0,sz);
    sun.position.set(sx+Math.sin(turn)*-30,height,sz+Math.cos(turn)*24);
  }
  function minuteOfDay() {
    if(controls.minutes!==undefined) return controls.minutes;
    return (540+(performance.now()-started)*1440/(rules.minutesPerDay*60_000))%1440;
  }
  // §43: the graphics choice may change while playing. The shadow map is rebuilt at its new size.
  const regraphics=()=>{
    graphics=currentGraphics();preset=presetOf(graphics);
    ratio=Math.min(devicePixelRatio,preset.maxRatio);renderer.setPixelRatio(ratio);
    if(preset.shadowSize!==shadowSize) {shadowSize=preset.shadowSize;sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(shadowSize,shadowSize);}
    resize();shadowElapsed=1;
  };
  const unwatchGraphics=watchGraphics(regraphics);
  let fine=0;
  function draw(now:number) {
    // 30 frames: every second display refresh is skipped (a little early, so 60 Hz screens do not drift to 20).
    if(graphics.fps===30&&now-last<1000/30-4) {frame=requestAnimationFrame(draw);return;}
    const dt=Math.min(.05,(now-last)/1000); last=now; elapsed+=dt;
    accumulator+=dt; shadowElapsed+=dt;
    if(controls.correction) {
      const fix=controls.correction, before=zone;
      controls.correction=undefined;
      // A small correction inside the same zone must not cancel the walk the player asked for.
      const keepRoute=fix.zone===zone&&distance(position,fix)<1.5?route:undefined;
      moveTo(fix.zone,{x:fix.x,z:fix.z},fix.origin,fix.place??(fix.zone===zone?place:''));
      let drive:Drive|undefined=fix.drive&&{x:fix.x,z:fix.z,h:fix.drive.h,v:fix.drive.v};
      const ride=fix.drive&&controls.vehicles?.get(fix.drive.id);
      // Steps the server has not answered yet are played again on top of its position.
      for(const step of fix.replay??[]) {
        if(drive) drive=ride&&isOutdoor(zone)?driveStep(zone,drive,step.dx,step.dz,handlingOf(ride.model as DriveModelId,ride.fuel,ride.service),blockers(ride.id),tick):drive;
        else position=physics.move({x:step.dx,z:step.dz});
      }
      if(drive) position={x:drive.x,z:drive.z};
      controls.driving=drive&&{id:fix.drive!.id,...drive};
      // The way is planned again from the corrected place: the old corner points may now lie behind a wall.
      if(keepRoute?.length) {const goal=keepRoute[keepRoute.length-1];route=findPath(zone,position,goal);marker.visible=route.length>0;marker.position.set(goal.x,.115,goal.z);}
      if(!keepRoute&&!(isOutdoor(before)&&isOutdoor(fix.zone)&&before!==fix.zone&&hops(before,fix.zone)===1)) focus.copy(followed(fix.zone,fix));
    }
    if(isHome(zone)) {
      const inside=homeNow(), key=inside?JSON.stringify([inside.wall,inside.floor,inside.pieces,inside.selected]):'';
      if(key!==homeDrawn) {
        const old=rooms.get(roomKey(zone));
        if(old) {old.group.removeFromParent();rooms.delete(roomKey(zone));}
        homeDrawn=key;showZone();
        // The furniture stops the character like a wall does.
        physics.dispose();physics=createPhysics(zone,position,inside?.pieces.map(pieceRect)??[]);
      }
    }
    // §32: a passenger goes where the vehicle goes.
    const lift=controls.me?[...controls.vehicles?.values()??[]].find(v=>v.zone===zone&&v.riders.split(',').includes(controls.me!)):undefined;
    if(lift) {
      const at=fleet.get(lift.id)??lift, back='open' in driveModels[lift.model as DriveModelId]?.55:0;
      position={x:at.x-Math.cos(at.h)*back,z:at.z+Math.sin(at.h)*back};
      route=[];marker.visible=false;controls.navigate=undefined;
    }
    if(controls.interact) {controls.interact=false;interact();}
    if(controls.driving) controls.navigate=undefined;
    if(controls.navigate) {
      const target=controls.navigate;
      controls.navigate=undefined;
      route=findPath(zone,position,target);
      marker.visible=route.length>0;
      marker.position.set(target.x,.115,target.z);
    }
    if(controls.rotate) {controls.rotate=false;targetAngle+=Math.PI/2;}
    if(controls.overview!==undefined) {aimed=controls.overview?least:1;controls.overview=undefined;}
    if(controls.zoom) {aimed=undefined;zoom*=Math.exp(controls.zoom*(zoom<.7?1.8:1));controls.zoom=0;}
    else if(aimed!==undefined) {zoom*=Math.exp((Math.log(aimed)-Math.log(zoom))*(1-Math.exp(-dt*5)));if(Math.abs(Math.log(aimed/zoom))<.01) aimed=undefined;}
    zoom=T.MathUtils.clamp(zoom,least,1.65);
    far=isOutdoor(zone)?T.MathUtils.clamp(Math.log(.6/zoom)/Math.log(.6/least),0,1):0;
    angle=T.MathUtils.lerp(angle,targetAngle,1-Math.exp(-dt*7));
    const input={...controls.direction};
    for(const key of keys) {
      const vector=directions[key]; if(vector){input.x+=vector.x;input.z+=vector.z;}
    }
    const manual=Boolean(input.x||input.z);
    if(manual) controls.onManual?.();
    if(manual){route=[];marker.visible=false;}
    const own=controls.driving&&controls.vehicles?.get(controls.driving.id), model=own&&handlingOf(own.model as DriveModelId,own.fuel,own.service);
    const inTheWay=own?blockers(own.id):[];
    let ahead=99;
    if(own&&controls.driving) ahead=clearAhead(controls.driving,model!.length);
    const riding=isOutdoor(zone)&&Boolean(controls.riding)&&!own;
    const carrying=Boolean(controls.carrying);
    let traveled=0;
    while(accumulator>=tick) {
      accumulator-=tick;
      if(controls.hold||controls.waiting||lift||controls.driving&&!own) continue;
      if(own&&controls.driving&&isOutdoor(zone)) {
        const now=controls.driving, steer=Math.sign(input.x);
        let gas=Math.sign(-input.z||controls.pedal||0);
        if(keys.has('Space')) gas=now.v>0?-1:0;
        // The vehicle brakes by itself for people and traffic in front of it.
        if(now.v>=0&&gas>=0&&ahead<.6+now.v*now.v/(2*model!.brake)*1.25) gas=now.v>0?-1:0;
        if(!gas&&!steer&&!now.v) continue;
        if(!gas&&!now.v) continue;
        const next=driveStep(zone,now,gas,steer,model!,inTheWay,tick);
        traveled+=Math.hypot(next.x-now.x,next.z-now.z);
        controls.driving={id:now.id,...next};
        position={x:next.x,z:next.z};
        controls.onTick?.({dx:gas,dz:steer,reach:1,sprint:false,riding:false,zone,drive:true,x:next.x,z:next.z,h:next.h,v:next.v});
        continue;
      }
      const node=route[0], length=Math.hypot(input.x,input.z);
      let x=0,z=0;
      const sprint=Boolean(controls.sprint||keys.has('ShiftLeft'));
      const stride=strideSpeed({carrying,riding,sprint})*tick;
      if(manual) {
        x=(input.x*Math.cos(angle)+input.z*Math.sin(angle))*stride/length;
        z=(input.z*Math.cos(angle)-input.x*Math.sin(angle))*stride/length;
      } else if(node) {
        const remaining=distance(position,node);
        if(remaining<.045) {route.shift();marker.visible=route.length>0;}
        else {const fraction=Math.min(1,stride/remaining);x=(node.x-position.x)*fraction;z=(node.z-position.z)*fraction;}
      }
      if(x||z) {
        const next=physics.move({x,z});
        traveled+=distance(next,position);
        position=next;
        controls.onTick?.({dx:x,dz:z,reach:stride,sprint,riding,zone,x:next.x,z:next.z});
        const heading=Math.atan2(x,z);
        const delta=heading-avatar.group.rotation.y;
        avatar.group.rotation.y+=riding?Math.atan2(Math.sin(delta),Math.cos(delta))*.3:delta;
      }
    }
    if(isOutdoor(zone)&&!controls.waiting&&!controls.hold) {
      // Walking or driving over the border leads on into the next neighbourhood.
      const reach=own?4:1.2, gate=gatesOf(zone).find(g=>distance(g.at,position)<reach);
      if(!gate) {if(armed&&gatesOf(zone).every(g=>distance(g.at,position)>(own?6:3))) armed=undefined;}
      else if(armed!==gate.to&&traveled>0) {armed=gate.to;controls.onBorder?.(gate.to);}
    }
    if(controls.uniform!==worn) {
      // Work clothes go on when a duty starts and come off when it ends.
      const next=mine();worn=controls.uniform;
      next.group.position.copy(avatar.group.position);next.group.rotation.copy(avatar.group.rotation);
      next.group.add(bike.group,crate);scene.add(next.group);avatar.dispose();avatar=next;
    }
    const step=controls.step;
    if(step&&step!==lastStep) {route=[];marker.visible=false;}
    lastStep=step;
    walking+=((dt>0?traveled/dt:0)-walking)*Math.min(1,dt*14);
    const still=walking<.25&&!route.length, spot=controls.activity&&controls.activity!=='sit'&&activityAt(controls.activity,zone);
    const sat=controls.activity==='sit'&&still?poseOf('sit',zone,position):undefined;
    const doing=controls.activity&&(sat||spot&&distance(spot,position)<=spot.reach+.4)&&still?controls.activity:undefined;
    const seated=controls.lesson&&zone in campuses&&still&&distance(controls.lesson,position)<.4;
    if(seated) {avatar.group.position.set(controls.lesson!.x,.02,controls.lesson!.z);avatar.group.rotation.y=Math.PI;}
    else if(doing) {const at=sat??poseOf(doing,zone,position)!;avatar.group.position.set(at.x,at.y,at.z);avatar.group.rotation.y=at.ry;}
    else avatar.group.position.set(position.x,floorOf(zone),position.z);
    const openRide=Boolean(model&&'open' in model), openLift=Boolean(lift&&'open' in driveModels[lift.model as DriveModelId]);
    if(lift) avatar.group.rotation.y=(fleet.get(lift.id)??lift).h+Math.PI/2;
    if(own&&controls.driving) avatar.group.rotation.y=controls.driving.h+Math.PI/2;
    avatar.group.visible=(!own||openRide)&&(!lift||openLift);
    if(step?.face&&still&&!own) {const turn=Math.atan2(step.face.x-position.x,step.face.z-position.z)-avatar.group.rotation.y;avatar.group.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*9);}
    crate.visible=carrying&&step?.pose!=='pick';
    bike.group.visible=riding;
    bike.roll(traveled);
    // §44: one footfall per stride on foot; what surrounds the character is told to the sound a few times a second.
    const running=Boolean(controls.sprint||keys.has('ShiftLeft'));
    if(!own&&!lift&&!riding&&traveled>0) {
      paced+=traveled;
      // Characters cover 5 to 8 units a second: a longer reach than a real stride keeps it a walk, not a drumroll.
      if(paced>(running?2.8:2.3)) {paced=0;play(isOutdoor(zone)?running?'run':'step':'indoorStep');}
    }
    if((listened+=dt)>.25) {
      listened=0;
      const hour=minuteOfDay()/60, night=hour<6||hour>20, out=isOutdoor(zone);
      const sites=out&&controls.plots?.hood===zone?lotsOf(zone).filter(lot=>controls.plots!.list.some(plot=>plot.n===lot.n&&plot.status==='active')):[];
      // The district's own building yard is always at work by day.
      const yard=zone==='district'?buildings.find(item=>item.id==='site'):undefined;
      const building=night?0:Math.max(0,...[...sites,...yard?[yard]:[]].map(at=>1-distance(at,position)/14));
      setSoundWorld({outdoor:out,night,market:zone==='market',traffic:out?night?.25:.7:0,building,
        engine:own&&controls.driving?.12+Math.min(1,Math.abs(controls.driving.v)/8):0,rain:out?weather():0});
    }
    avatar.animate(elapsed,{speed:own?0:walking,riding:riding||openRide||openLift,carrying,pose:seated||doing==='sit'?'rest':doing??(step&&still?step.pose:'none'),prop:step?step.prop:carrying?undefined:controls.holding});
    if(!town.group.visible) {town.people(dt,elapsed);syncVisitors(dt,elapsed);}
    else if(visitors.size) clearVisitors();
    if(town.group.visible) {
      town.tick(dt,elapsed);
      // Buildings rising on a plot stop the character once their frame stands.
      if(zone===town.id) {
        const solids=town.solids(), key=JSON.stringify(solids);
        if(key!==blocked) {blocked=key;physics.dispose();physics=createPhysics(zone,position,solids);}
      }
      town.cars.tick(dt,[position,...[...fleet.values()].filter(item=>item.zone===zone),...town.npcs.filter(npc=>npc.model.group.visible).map(npc=>npc.model.group.position),...[...views.values()].filter(view=>view.zone===zone)]);
    }
    syncFleet(dt);
    splash(doing);
    const others=syncRemotes(dt,elapsed);
    // Something that takes time is watched from close to the middle of the screen.
    if(own&&controls.driving) desiredFocus.set(position.x+Math.cos(controls.driving.h)*controls.driving.v*.22,0,position.z-Math.sin(controls.driving.h)*controls.driving.v*.22);
    else if(controls.anchor?.follow&&controls.anchor.zone===zone) desiredFocus.set(position.x,0,position.z);
    else desiredFocus.copy(followed(zone,position));
    if(pan.lengthSq()) {
      // Keys bring the camera back to the character; the look-around stays inside a sane distance.
      if(manual||controls.driving) pan.multiplyScalar(Math.exp(-dt*6));
      pan.clampLength(0,90);desiredFocus.add(pan);
    }
    if(far&&isOutdoor(zone)) {const o=offsetOf(zone);desiredFocus.lerp(cityMiddle.set(plotEdge.x*5-o.x,0,plotEdge.z*4-o.z),far*far);}
    focus.lerp(desiredFocus,1-Math.exp(-dt*(far?9:4)));
    const back=1+Math.max(0,1/zoom-1)*.5;
    camera.position.set(focus.x+Math.sin(angle)*48*back,42.7*back,focus.z+Math.cos(angle)*48*back);
    camera.lookAt(focus);
    // Depth range only as deep as the view needs: with 0.1–6000 the depth buffer could not tell layers a few
    // millimetres apart (pavement, kerb band, parking lines) and they flickered as the camera turned.
    const depth=Math.min(6000,64*back+400/Math.min(1,zoom));
    if(camera.zoom!==zoom||camera.far!==depth){camera.zoom=zoom;camera.near=1;camera.far=depth;camera.updateProjectionMatrix();}
    // Draw the tag above rooftops when the character passes behind a building.
    ghost(avatar.group);
    placeLabel(badge,avatar.group,riding||own?2.55:doing==='sleep'?.75:doing==='sport'?2.75:2.1);
    const anchor=controls.anchor;
    if(anchor) {
      anchor.element.hidden=anchor.zone!==zone;
      projection.set(anchor.x??position.x,anchor.y,anchor.z??position.z).project(camera);
      const px=T.MathUtils.clamp((projection.x+1)*width/2,98,width-98), py=T.MathUtils.clamp((1-projection.y)*height/2,200,height-90);
      anchor.element.style.transform=`translate(${px}px,${py}px) translate(-50%, -100%)`;
    }
    const boxes:[number,number,number,number][]=[];
    for(const spot of controls.hotspots?.values()??[]) {
      projection.set(spot.x??position.x,spot.y,spot.z??position.z).project(camera);
      let px=(projection.x+1)*width/2, py=(1-projection.y)*height/2;
      const outside=px<10||px>width-10||py<70||py>height-70;
      // A seat a few steps away stays offered (held at the screen's edge): an upright phone shows only a few steps to the side.
      const beside=spot.element.dataset.spot?.startsWith('ride-')&&Math.hypot((spot.x??position.x)-position.x,(spot.z??position.z)-position.z)<8;
      spot.element.hidden=spot.zone!==zone||far>.06||outside&&!spot.guide&&!beside&&isOutdoor(zone);
      if(spot.element.hidden) continue;
      const half=spot.element.offsetWidth/2+6, tall=spot.element.offsetHeight;
      py=T.MathUtils.clamp(py,tall+(width<600?162:84),height-(width<=480?196:width<600?150:96));
      // The screen's own buttons keep both edges.
      const edge=py-tall<300&&py>80?58:0;px=T.MathUtils.clamp(px,half+edge,width-half-edge);
      // Buttons that would cover one another move up.
      for(const [x,y,w,h] of boxes) if(Math.abs(px-x)<half+w&&py>y-h&&py-tall<y) py=Math.max(tall+60,y-h-4);
      boxes.push([px,py,half,tall]);
      spot.element.style.transform=`translate(${Math.round(px)}px,${Math.round(py)}px) translate(-50%, -100%)`;
    }
    camera.getWorldDirection(viewDirection).negate();
    for(const {label,model} of town.npcs) {
      label.hidden=far>.06||!town.group.visible||!model.group.visible||!visible(model.group);
      if(!label.hidden) placeLabel(label,model.group,1.8);
    }
    for(const v of visitors.values()) {
      v.label.hidden=isOutdoor(zone);
      if(!v.label.hidden) placeLabel(v.label,v.model.group,1.8);
    }
    for(const view of views.values()) {
      view.label.hidden=far>.06||view.zone!==zone||(isOutdoor(zone)&&!visible(view.model.group));
      if(!view.label.hidden) placeLabel(view.label,view.model.group,1.8);
    }
    if(isOutdoor(zone)) {preload(zone,probeAt??position);city.tick(elapsed,zone,isOpen,far,nextDoor?.id);} else dropAhead();
    if(nextDoor) nextDoor.group.visible=far<.5;
    for(const [id,plate] of plates) {
      plate.hidden=far<.3||!isOutdoor(zone);
      if(plate.hidden||!isOutdoor(zone)) continue;
      const o=offsetOf(zone),p=offsetOf(id),open=id===zone||isOpen(id);
      plate.className='hood-plate'+(id===zone?' here':open?'':' locked');
      plate.lastElementChild!.textContent=id===zone?'Buradasın':open?specOf[id].theme:'Kilitli';
      projection.set(p.x-o.x,open?6:16,p.z-o.z).project(camera);
      plate.style.transform=`translate(${(projection.x+1)*width/2}px,${(1-projection.y)*height/2}px) translate(-50%,-50%)`;
    }
    light();
    if(shadowElapsed>preset.shadowEvery){renderer.shadowMap.needsUpdate=true;shadowElapsed=0;}
    const door=isOutdoor(zone)?undefined:portals[zone].inside;
    doorMarker.visible=Boolean(door);
    if(door) doorMarker.position.set(door.x,.132,door.z);
    doorMarker.material.opacity=.64+Math.sin(elapsed*3)*.25;
    const courierTarget=controls.courierTarget;
    courierMarker.visible=isOutdoor(zone)&& Boolean(courierTarget);
    if(courierTarget) {
      courierMarker.position.set(courierTarget.x,.16,courierTarget.z);
      courierMarker.material.opacity=.76+Math.sin(elapsed*3)*.2;
    }
    shading.uTime.value=elapsed;
    shading.uReveal.value=isOutdoor(zone)&&doing!=='sport'&&far<.02?metro(zone)?1.6:1:0;
    shading.uFocus.value.copy(avatar.group.position).setY(.9);
    shading.uToCamera.value.copy(viewDirection);
    rooms.get(roomKey(zone))?.face(viewDirection);
    renderer.render(scene,camera);
    frames++;rendered++;
    // A device that cannot keep up gets a slightly softer picture instead of a slower game.
    if(elapsed>3&&dt>0) {
      const budget=1/graphics.fps;
      slow=T.MathUtils.clamp(slow+(dt>budget*1.3?dt:-dt*.6),0,2);
      fine=dt<budget*1.15?fine+dt:0;
      if(slow>1.2&&ratio>.75) {ratio=Math.max(.75,ratio*.82);renderer.setPixelRatio(ratio);resize();slow=0;fine=0;}
      // Comfortably inside the budget for four seconds: the picture gets sharper again, up to what the level allows.
      else if(fine>4&&ratio<Math.min(devicePixelRatio,preset.maxRatio)) {ratio=Math.min(Math.min(devicePixelRatio,preset.maxRatio),ratio*1.1);renderer.setPixelRatio(ratio);resize();fine=0;}
    }
    if(now-report>200) {
      if(import.meta.env.DEV) {
        projection.set(doors.district.x,0,doors.district.z).project(camera);
        canvas.dataset.marketDoor = [(projection.x+1)*width/2,(1-projection.y)*height/2].join(',');
        projection.set(doors.barberDistrict.x,0,doors.barberDistrict.z).project(camera);
        canvas.dataset.barberDoor = [(projection.x+1)*width/2,(1-projection.y)*height/2].join(',');
        projection.set(portals.office.outside.x,0,portals.office.outside.z).project(camera);
        canvas.dataset.officeDoor = [(projection.x+1)*width/2,(1-projection.y)*height/2].join(',');
      }
      const minutes=(540+Math.floor((now-started)*1440/(rules.minutesPerDay*60_000)))%1440;
      const clock=`${twoDigits(Math.floor(minutes/60))}:${twoDigits(minutes%60)}`;
      const portal=nearbyPortal();
      showWorld();
      update({zone,origin,place,position,visited,clock,nearby:Boolean(portal),nearbyPortal:portal,ready:true,others,far:far>.1,speed:controls.driving?Math.abs(controls.driving.v):0,fps:Math.round(frames*1000/(now-report))});
      frames=0;report=now;
    }
    frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
  // §43: in the background nothing is drawn, and the clock does not jump when the game comes back.
  const sleep=()=>{cancelAnimationFrame(frame);frame=0;};
  const wake=()=>{if(frame||disposed) return;last=performance.now();report=last;frames=0;frame=requestAnimationFrame(draw);};
  const onVisible=()=>{if(document.hidden) sleep();else wake();};
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener('life-background',sleep);window.addEventListener('life-foreground',wake);
  signal.addEventListener('abort',()=>{
    document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('life-background',sleep);window.removeEventListener('life-foreground',wake);unwatchGraphics();
    controls.pose=undefined;dropAhead();city.dispose();disposed=true;
    cancelAnimationFrame(frame); observer.disconnect(); physics.dispose(); skyMap.dispose(); pmrem.dispose(); renderer.dispose();
    scene.traverse(node=>{
      if(!(node instanceof T.Mesh)) return;
      if(node.geometry!==birdWing) node.geometry.dispose();
      const material=node.material;
      if(material===solidMaterial||material===birdMaterial) return;
      if(material instanceof T.MeshBasicMaterial || (material instanceof T.MeshStandardMaterial&&material.map)) {
        material.map?.dispose();
        material.dispose();
      }
    });
    host.replaceChildren();
  },{once:true});
}
