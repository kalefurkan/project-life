import * as T from 'three';
import {createPhysics, distance, findPath, initPhysics} from '@life/game-engine';
import {activitySpots, buildings, doors, patrols, portals, spawn} from '@life/world-system';
import {brand,rules,strideSpeed,topColor} from '@life/game-config';
import type {Point, Zone} from '@life/shared';
import {barbershop, cargoCrate, district, ihlamurSquare, lodgingInterior, market, motorcycle, officeInterior, person} from './art';

import type {Controls, SceneState} from './scene-state';

export async function mountScene(host:HTMLElement, controls:Controls, update:(state:SceneState)=>void, signal:AbortSignal, avatarColor:number, start?:{zone:Zone;x:number;z:number}, look?:Record<string,string>) {
  await initPhysics();
  if(signal.aborted) return;
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.11;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.domElement.setAttribute('aria-label','Üç boyutlu oyun dünyası');
  host.append(renderer.domElement);
  const scene=new T.Scene();
  scene.background=new T.Color(brand.palette.background);
  scene.add(new T.HemisphereLight(0xdcedef,0x7a846a,1.48));
  const sun=new T.DirectionalLight(0xffe3bd,2.35);
  sun.position.set(-22,29,14);
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-31,right:31,top:28,bottom:-28,near:1,far:85});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.035;
  sun.castShadow=true;
  scene.add(sun);
  const camera=new T.OrthographicCamera(-15,15,10,-10,.1,160);
  const outdoor=district(), store=market(), salon=barbershop(), office=officeInterior(), lodging=lodgingInterior(), ihlamur=ihlamurSquare(), avatar=person(avatarColor,false,look);
  const bike=motorcycle();
  const crate=cargoCrate();
  crate.position.set(0,1.05,.39);
  avatar.group.add(bike.group,crate);
  const badge=document.createElement('div');
  badge.className='avatar-tag'; badge.textContent='SEN';
  host.append(badge);
  const npcs=patrols.map((route,index)=>{
    const model=person([0x779f8a,0xa76b74,0x68879e,0xa59455][index],true);
    const label=document.createElement('div');
    label.className='npc-tag'; label.textContent='NPC'; host.append(label);
    let node=1, position={...route[0]};
    return {model,label,tick(dt:number,time:number) {
      const next=route[node], remaining=distance(position,next), pace=Math.min(remaining,dt*(1.7+index*.17));
      if(remaining>.02) {
        position={x:position.x+(next.x-position.x)*pace/remaining,z:position.z+(next.z-position.z)*pace/remaining};
        model.group.rotation.y=Math.atan2(next.x-position.x,next.z-position.z);
      } else node=(node+1)%route.length;
      model.group.position.set(position.x,.1,position.z);
      model.animate(time+index,true);
    }};
  });
  for(const {model} of npcs) outdoor.add(model.group);
  type View={model:ReturnType<typeof person>;label:HTMLElement;x:number;z:number;zone:Zone;outfit:string};
  const views=new Map<string,View>();
  function syncRemotes(dt:number,time:number) {
    const remotes=controls.remotes;
    let here=0;
    for(const [id,view] of views) if(!remotes?.has(id)) {view.model.group.removeFromParent();view.label.remove();views.delete(id);}
    for(const remote of remotes?.values()??[]) {
      let view=views.get(remote.id);
      if(view&&view.outfit!==remote.outfit) {view.model.group.removeFromParent();view.label.remove();views.delete(remote.id);view=undefined;}
      if(!view) {
        const model=person(topColor(remote.outfit),false,remote.appearance?JSON.parse(remote.appearance):undefined);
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
      view.model.group.position.set(view.x,.1,view.z);
      view.model.group.visible=remote.zone===zone;
      view.model.animate(time+view.x,step>.003&&!jump);
      if(view.model.group.visible) here++;
    }
    return here;
  }
  const marker=new T.Mesh(new T.RingGeometry(.29,.38,24),new T.MeshBasicMaterial({color:0xeafdc6,side:T.DoubleSide}));
  const doorMarker=new T.Mesh(new T.RingGeometry(.54,.62,32),new T.MeshBasicMaterial({color:0xe9febb,side:T.DoubleSide,transparent:true}));
  doorMarker.rotation.x=-Math.PI/2;
  const barberDoorMarker=doorMarker.clone();
  barberDoorMarker.position.set(doors.barberDistrict.x,.132,doors.barberDistrict.z);
  const officeDoorMarker=doorMarker.clone();
  officeDoorMarker.position.set(portals.office.outside.x,.132,portals.office.outside.z);
  const courierMarker=new T.Mesh(new T.RingGeometry(.75,.94,32),
    new T.MeshBasicMaterial({color:0xe9a653,side:T.DoubleSide,transparent:true}));
  courierMarker.rotation.x=-Math.PI/2;
  courierMarker.visible=false;
  marker.rotation.x=-Math.PI/2; marker.visible=false;
  // A flat ring marks every place where a need can be looked after.
  for(const [kind,spot] of Object.entries(activitySpots)) {
    const ring=new T.Mesh(new T.RingGeometry(.5,.6,32),new T.MeshBasicMaterial({color:kind==='social'?0xf2c879:0x9fd6e0,side:T.DoubleSide,transparent:true,opacity:.75}));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(spot.x,spot.zone==='district'?.19:.03,spot.z);
    (spot.zone==='lodging'?lodging:outdoor).add(ring);
  }
  scene.add(outdoor,store,salon,office,lodging,ihlamur,avatar.group,marker,doorMarker,barberDoorMarker,officeDoorMarker,courierMarker);
  let zone:Zone=start?.zone??'district', position=start?{x:start.x,z:start.z}:{...spawn}, route:Point[]=[], visited=false;
  function showZone() {
    store.visible=zone==='market';
    salon.visible=zone==='barber';
    office.visible=zone==='office';
    lodging.visible=zone==='lodging';
    ihlamur.visible=zone==='ihlamur';
    outdoor.visible=zone==='district';
  }
  showZone();
  let physics=createPhysics(zone,position), angle=.72, targetAngle=.72, zoom=1;
  let width=1,height=1;
  // A fresh character keeps the original opening camera; a resumed one starts framed on where it was.
  const resumed=start&&(start.zone!=='district'||distance(start,spawn)>.5);
  const focus=resumed?new T.Vector3(start.x*.65,0,start.zone==='district'?start.z*.65:start.z*.38):new T.Vector3(-.5,0,0), desiredFocus=new T.Vector3();
  function resize() {
    width=Math.max(1,host.clientWidth); height=Math.max(1,host.clientHeight);
    renderer.setSize(width,height);
    const view=zone==='district' ? (width/height<.8?15:17.5) : (width/height<.8?10:7.5);
    camera.top=view; camera.bottom=-view;
    camera.left=-view*width/height; camera.right=-camera.left;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize); observer.observe(host); resize();
  const keys=new Set<string>();
  const directions:Record<string,Point>={KeyW:{x:0,z:-1},ArrowUp:{x:0,z:-1},KeyS:{x:0,z:1},ArrowDown:{x:0,z:1},KeyA:{x:-1,z:0},ArrowLeft:{x:-1,z:0},KeyD:{x:1,z:0},ArrowRight:{x:1,z:0}};
  function keydown(e:KeyboardEvent) {
    if(e.target instanceof HTMLElement && e.target.closest('input, dialog')) return;
    if(e.code in directions) e.preventDefault();
    keys.add(e.code);
    if(e.code==='KeyE'&&!e.repeat) controls.interact=true;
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
  let pinched=false;
  function separation() {
    const [a,b]=touches.values();
    return a&&b?a.distanceTo(b):0;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
    pinched ||= touches.size>1;
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    const point=touches.get(e.pointerId);
    if(!point||touches.size!==2) return;
    const before=separation(); point.set(e.clientX,e.clientY);
    controls.zoom+=(separation()-before)*.004;
  },{signal});
  canvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);if(!touches.size) pinched=false;},{signal});
  canvas.addEventListener('pointerup',e=>{
    if(!touches.delete(e.pointerId)) return;
    if(pinched) { if(!touches.size) pinched=false; return; }
    const rect=canvas.getBoundingClientRect(), hit=new T.Vector3();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/width*2-1,1-(e.clientY-rect.top)/height*2),camera);
    if(!ray.ray.intersectPlane(ground,hit)) return;
    route=findPath(zone,position,hit);
    marker.visible=route.length>0;
    marker.position.set(hit.x,.115,hit.z);
  },{signal});
  canvas.addEventListener('wheel',e=>{e.preventDefault();controls.zoom-=e.deltaY*.0011;},{signal,passive:false});
  const projection=new T.Vector3();
  const visibilityRay=new T.Ray();
  const viewDirection=new T.Vector3();
  const rooftop=new T.Vector3();
  const buildingVolumes=buildings.map(b=>new T.Box3(
    new T.Vector3(b.x-b.w/2,0,b.z-b.d/2),
    new T.Vector3(b.x+b.w/2,b.h+.3,b.z+b.d/2)
  ));
  function visible(object:T.Object3D) {
    visibilityRay.origin.copy(object.position).y+=1.7;
    visibilityRay.direction.copy(viewDirection);
    return !buildingVolumes.some(box=>visibilityRay.intersectBox(box,rooftop));
  }
  function placeLabel(label:HTMLElement,object:T.Object3D,offset:number) {
    projection.copy(object.position); projection.y+=offset; projection.project(camera);
    label.style.transform=`translate(${(projection.x+1)*width/2}px,${(1-projection.y)*height/2}px) translate(-50%, -100%)`;
  }
  function nearbyPortal():keyof typeof portals|null {
    if(zone!=='district') return distance(position,portals[zone].inside)<=1.5?zone:null;
    if(distance(position,portals.market.outside)<=1.5) return 'market';
    if(distance(position,portals.barber.outside)<=1.5) return 'barber';
    if(distance(position,portals.ihlamur.outside)<=1.5) return 'ihlamur';
    if(distance(position,portals.lodging.outside)<=1.5) return 'lodging';
    if(distance(position,portals.office.outside)<=1.5) return 'office';
    return null;
  }
  function interact() {
    const portal=nearbyPortal();
    if(!portal) return;
    const entering=zone==='district';
    const before={zone,position:{...position}};
    moveTo(entering?portal:'district',entering?portals[portal].spawn:portals[portal].outside);
    focus.set(position.x,0,entering?0:position.z);
    controls.onPortal?.(portal,entering?'enter':'exit',before,{zone,position:{...position}});
  }
  function moveTo(next:Zone,at:Point) {
    zone=next;
    visited ||= zone==='market';
    position={...at};
    physics.dispose(); physics=createPhysics(zone,position);
    showZone();
    route=[];marker.visible=false;
    resize();
  }
  controls.pose=()=>({zone,position:{...position}});
  let last=performance.now(), report=last, frames=0, frame=0, elapsed=0;
  let accumulator=0, shadowElapsed=1;
  const started=last;
  const twoDigits=(value:number)=>String(value).padStart(2,'0');
  const tick=1/60;
  function draw(now:number) {
    const dt=Math.min(.05,(now-last)/1000); last=now; elapsed+=dt;
    accumulator+=dt; shadowElapsed+=dt;
    if(controls.correction) {
      const fix=controls.correction;
      controls.correction=undefined;
      // A small correction inside the same zone must not cancel the walk the player asked for.
      const keepRoute=fix.zone===zone&&distance(position,fix)<1.5?route:undefined;
      moveTo(fix.zone,{x:fix.x,z:fix.z});
      if(keepRoute) {route=keepRoute;marker.visible=route.length>0;}
      // Steps the server has not answered yet are played again on top of its position.
      for(const step of fix.replay??[]) position=physics.move({x:step.dx,z:step.dz});
      focus.set(fix.x*.65,0,fix.zone==='district'?fix.z*.65:fix.z*.38);
    }
    if(controls.interact) {controls.interact=false;interact();}
    if(controls.navigate) {
      const target=controls.navigate;
      controls.navigate=undefined;
      route=findPath(zone,position,target);
      marker.visible=route.length>0;
      marker.position.set(target.x,.115,target.z);
    }
    if(controls.rotate) {controls.rotate=false;targetAngle+=Math.PI/2;}
    zoom=T.MathUtils.clamp(zoom+controls.zoom,.75,1.65);controls.zoom=0;
    angle=T.MathUtils.lerp(angle,targetAngle,1-Math.exp(-dt*7));
    const input={...controls.direction};
    for(const key of keys) {
      const vector=directions[key]; if(vector){input.x+=vector.x;input.z+=vector.z;}
    }
    const manual=Boolean(input.x||input.z);
    if(manual){route=[];marker.visible=false;}
    const riding=zone==='district'&&Boolean(controls.riding);
    const carrying=Boolean(controls.carrying);
    let traveled=0;
    while(accumulator>=tick) {
      accumulator-=tick;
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
    avatar.group.position.set(position.x,.1,position.z);
    crate.visible=carrying;
    bike.group.visible=riding;
    bike.roll(traveled);
    avatar.animate(elapsed,traveled>.001||Boolean(route.length),riding,carrying);
    for(const npc of npcs) if(outdoor.visible) npc.tick(dt,elapsed);
    const others=syncRemotes(dt,elapsed);
    desiredFocus.set(position.x*.65,0,zone==='district'?position.z*.65:position.z*.38);
    focus.lerp(desiredFocus,1-Math.exp(-dt*4));
    camera.position.set(focus.x+Math.sin(angle)*36,32,focus.z+Math.cos(angle)*36);
    camera.lookAt(focus);
    if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
    // Draw the tag above rooftops when the character passes behind a building.
    placeLabel(badge,avatar.group,riding?2.55:2.1);
    camera.getWorldDirection(viewDirection).negate();
    for(const {label,model} of npcs) {
      label.hidden=!outdoor.visible||!visible(model.group);
      if(!label.hidden) placeLabel(label,model.group,1.95);
    }
    for(const view of views.values()) {
      view.label.hidden=!view.model.group.visible||(zone==='district'&&!visible(view.model.group));
      if(!view.label.hidden) placeLabel(view.label,view.model.group,1.95);
    }
    if(shadowElapsed>.12){renderer.shadowMap.needsUpdate=true;shadowElapsed=0;}
    const door=zone==='district'?doors.district:portals[zone].inside;
    barberDoorMarker.visible=zone==='district';
    officeDoorMarker.visible=zone==='district';
    doorMarker.position.set(door.x,.132,door.z);
    doorMarker.material.opacity=.64+Math.sin(elapsed*3)*.25;
    const courierTarget=controls.courierTarget;
    courierMarker.visible=zone==='district' && Boolean(courierTarget);
    if(courierTarget) {
      courierMarker.position.set(courierTarget.x,.16,courierTarget.z);
      courierMarker.material.opacity=.76+Math.sin(elapsed*3)*.2;
    }
    renderer.render(scene,camera);
    frames++;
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
      update({zone,position,visited,clock,nearby:Boolean(portal),nearbyPortal:portal,ready:true,others,fps:Math.round(frames*1000/(now-report))});
      frames=0;report=now;
    }
    frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
  signal.addEventListener('abort',()=>{
    controls.pose=undefined;
    cancelAnimationFrame(frame); observer.disconnect(); physics.dispose(); renderer.dispose();
    scene.traverse(node=>{
      if(!(node instanceof T.Mesh)) return;
      const material=node.material;
      if(material instanceof T.MeshBasicMaterial || (material instanceof T.MeshStandardMaterial&&material.map)) {
        material.map?.dispose();
        material.dispose();
        node.geometry.dispose();
      }
    });
    host.replaceChildren();
  },{once:true});
}
