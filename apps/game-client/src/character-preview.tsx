import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {eyeHeight,humanReady,person,type Pose} from './art/character';
import {Icon} from './icons';
import {t as tt} from './i18n';

type Stage={scene:T.Scene;camera:T.PerspectiveCamera;renderer:T.WebGLRenderer;draw:()=>void};
const turn=(value:number)=>((value+180)%360+360)%360-180;

/** The creation stage: a lit podium, drag to turn, and a short greeting. Holds still when motion is reduced. */
export default function CharacterPreview({look,shirt,focus='face',onRandom}:{look:Record<string,string>;shirt:number;focus?:'face'|'body';onRandom?:()=>void}) {
  const host=useRef<HTMLDivElement>(null);
  const stage=useRef<Stage>(null);
  const model=useRef<ReturnType<typeof person>>(null);
  const drag=useRef<{pointer:number;x:number;angle:number}|null>(null);
  const pose=useRef<{pose:Pose;until:number}>({pose:'none',until:0});
  const view=useRef({face:focus==='face',angle:15,y:focus==='face'?1.55:.92,z:focus==='face'?1.95:4.6});
  const [face,setFace]=useState(focus==='face');
  const [angle,setAngle]=useState(15);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>setFace(focus==='face'),[focus]);
  view.current.face=face;view.current.angle=angle;
  const lookRef=useRef(look);lookRef.current=look;

  useEffect(()=>{
    const element=host.current!;
    let renderer:T.WebGLRenderer;
    try {renderer=new T.WebGLRenderer({antialias:true,alpha:true});}
    catch {setUnavailable(true);return;}
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.02;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.shadowMap.enabled=true;
    renderer.domElement.setAttribute('aria-label','Canlı 3B karakter önizlemesi');
    renderer.domElement.setAttribute('role','img');
    element.append(renderer.domElement);
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(28,1,.01,30);
    const solid=(color:number)=>new T.MeshStandardMaterial({color,roughness:.7});
    const podium=new T.Group();
    for(const [r,h,y,color] of [[.82,.1,-.05,0xc0a1df],[.9,.1,-.15,0x715096],[1.02,.12,-.26,0x47345e]] as const) {
      const disc=new T.Mesh(new T.CylinderGeometry(r,r+.03,h,64),solid(color));disc.position.y=y;disc.receiveShadow=true;podium.add(disc);
    }
    scene.add(podium,new T.HemisphereLight(0xfff6ea,0xe0b795,1.9));
    const key=new T.DirectionalLight(0xfff0dc,2.4);key.position.set(-2.4,4,4.2);key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);key.shadow.radius=4;key.shadow.normalBias=.02;Object.assign(key.shadow.camera,{left:-1.4,right:1.4,top:2.2,bottom:-1,near:1,far:10});
    const fill=new T.DirectionalLight(0xcfe6f5,.8);fill.position.set(4,1.4,2);
    const rim=new T.DirectionalLight(0xdabfff,2.2);rim.position.set(1.6,3,-4);
    scene.add(key,fill,rim);
    const resize=()=>{
      const {clientWidth:width,clientHeight:height}=element;
      if(!width||!height) return;
      camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);
    };
    const draw=()=>{
      const v=view.current, avatar=model.current, tall=avatar?.group.scale.y??1;
      if(!avatar||!element.clientWidth) return;
      const narrow=Math.max(1,.62/camera.aspect), goalY=v.face?(eyeHeight(lookRef.current)-.05)*tall:.86, goalZ=(v.face?1.35:4.7)*(v.face?1:narrow), k=still?1:.14;
      v.y+=(goalY-v.y)*k;v.z+=(goalZ-v.z)*k;
      camera.position.set(0,v.y+(v.face?.04:.2),v.z);camera.lookAt(0,v.y,0);
      const goal=T.MathUtils.degToRad(v.angle);
      avatar.group.rotation.y+=still?goal-avatar.group.rotation.y:Math.atan2(Math.sin(goal-avatar.group.rotation.y),Math.cos(goal-avatar.group.rotation.y))*.25;
      const time=still?1:performance.now()/1000;
      avatar.animate(time,{pose:time<pose.current.until?pose.current.pose:'none',blink:!still});
      renderer.render(scene,camera);
    };
    stage.current={scene,camera,renderer,draw};
    const observer=new ResizeObserver(()=>{resize();draw();});observer.observe(element);resize();
    let frame=0;
    // The skin and hair atlases load once; a still stage draws again when they arrive.
    void humanReady().then(()=>stage.current?.draw());
    if(!still) {const loop=()=>{draw();frame=requestAnimationFrame(loop);};frame=requestAnimationFrame(loop);}
    return ()=>{
      cancelAnimationFrame(frame);observer.disconnect();stage.current=null;
      podium.traverse(node=>{if(node instanceof T.Mesh) {node.geometry.dispose();node.material.dispose();}});
      renderer.dispose();renderer.domElement.remove();
    };
  },[]);

  useEffect(()=>{
    const current=stage.current;
    if(!current) return;
    const next=person(shirt,false,look), previous=model.current;
    next.group.rotation.y=previous?.group.rotation.y??T.MathUtils.degToRad(view.current.angle);
    for(let i=0;i<30;i++) next.animate(i/30,{blink:false});
    previous?.dispose();
    model.current=next;current.scene.add(next.group);current.draw();
  },[look,shirt]);
  useEffect(()=>()=>{model.current?.dispose();model.current=null;},[]);
  useEffect(()=>{stage.current?.draw();},[angle,face]);

  return <section className="character-preview" aria-label={tt('s01fabdb')}>
    <div className="character-preview-stage" ref={host}
      onPointerDown={event=>{
        if(unavailable||event.button!==0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current={pointer:event.pointerId,x:event.clientX,angle};
      }}
      onPointerMove={event=>{
        const start=drag.current;
        if(start?.pointer===event.pointerId) setAngle(turn(start.angle+(event.clientX-start.x)*.8));
      }}
      onLostPointerCapture={()=>{drag.current=null;}}>
      {unavailable&&<p>{tt('sceb49e5')}</p>}
    </div>
    {!unavailable&&<div className="character-tools">
      <div className="character-preview-views">
        <button type="button" aria-pressed={face} onClick={()=>setFace(true)}>Yüz</button>
        <button type="button" aria-pressed={!face} onClick={()=>setFace(false)}>Tam boy</button>
      </div>
      <button type="button" className="tool" onClick={()=>{pose.current={pose:'wave',until:performance.now()/1000+2.2};}}>Selam ver</button>
      {onRandom&&<button type="button" className="tool" onClick={onRandom}><Icon name="dice"/> Rastgele</button>}
      <label className="turn"><span>{tt('s43bc741')}</span><input type="range" min={-180} max={180} value={angle} onChange={event=>setAngle(event.currentTarget.valueAsNumber)}/></label>
    </div>}
  </section>;
}
