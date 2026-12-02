import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {person} from './art';

export default function CharacterPreview({look,shirt}:{look:Record<string,string>;shirt:number}) {
  const host=useRef<HTMLDivElement>(null);
  const stage=useRef<{scene:T.Scene;draw:()=>void}>(null);
  const drag=useRef<{pointer:number;x:number;angle:number}|null>(null);
  const [face,setFace]=useState(true);
  const [angle,setAngle]=useState(15);
  const [unavailable,setUnavailable]=useState(false);

  useEffect(()=>{
    const element=host.current!;
    let renderer:T.WebGLRenderer;
    try {
      renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    } catch {
      setUnavailable(true);
      return;
    }
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.16;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.domElement.setAttribute('aria-label','Canlı 3B karakter önizlemesi');
    renderer.domElement.setAttribute('role','img');
    element.append(renderer.domElement);

    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(30,1,.01,20);
    const plinth=new T.Mesh(
      new T.CylinderGeometry(.66,.72,.11,48),
      new T.MeshStandardMaterial({color:0x354640,roughness:.75}),
    );
    plinth.position.y=-.057;
    scene.add(plinth);
    const draw=()=>{
      const {clientWidth:width,clientHeight:height}=element;
      if(!width||!height) return;
      const avatar=scene.getObjectByName('avatar');
      const close=avatar?.userData.close;
      plinth.visible=!close;
      const scale=avatar?.scale.y??1;
      const targetY=close?1.5*scale:.87*scale;
      camera.position.set(0,targetY+(close?.045:.17),close?1.76:4.12);
      camera.lookAt(0,targetY,0);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
      renderer.setSize(width,height,false);
      renderer.render(scene,camera);
    };
    scene.add(new T.HemisphereLight(0xffeedb,0x536f76,1.35));
    const key=new T.DirectionalLight(0xffe2c6,2.25);
    key.position.set(-3,4,5);
    const fill=new T.DirectionalLight(0xc4dfec,.75);
    fill.position.set(4,1,2);
    const rim=new T.DirectionalLight(0xcdf5dc,1.8);
    rim.position.set(1,3,-4);
    scene.add(key,fill,rim);
    stage.current={scene,draw};
    const observer=new ResizeObserver(draw);
    observer.observe(element);
    return ()=>{
      observer.disconnect();
      stage.current=null;
      plinth.geometry.dispose();
      plinth.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  },[]);

  useEffect(()=>{
    const current=stage.current;
    if(!current) return;
    const {group}=person(shirt,false,look);
    group.name='avatar';
    current.scene.add(group);
    return ()=>{current.scene.remove(group);};
  },[look,shirt]);

  useEffect(()=>{
    const current=stage.current;
    const model=current?.scene.getObjectByName('avatar');
    if(!model) return;
    model.userData.close=face;
    model.rotation.y=T.MathUtils.degToRad(angle);
    current?.draw();
  },[look,shirt,angle,face]);

  return <section className="character-preview" aria-label="Karakter önizlemesi">
    <div className="character-preview-stage" ref={host}
      onPointerDown={event=>{
        if(unavailable||event.button!==0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current={pointer:event.pointerId,x:event.clientX,angle};
      }}
      onPointerMove={event=>{
        const start=drag.current;
        if(start?.pointer!==event.pointerId) return;
        const direction=start.angle+(event.clientX-start.x)*.8;
        setAngle(((direction+180)%360+360)%360-180);
      }}
      onLostPointerCapture={()=>{drag.current=null;}}>
      {unavailable&&<p>Bu tarayıcıda 3B önizleme açılamadı.</p>}
    </div>
    {!unavailable&&<>
      <div className="character-preview-views">
        <button type="button" className="account-secondary" aria-pressed={face} onClick={()=>setFace(true)}>Yüz</button>
        <button type="button" className="account-secondary" aria-pressed={!face} onClick={()=>setFace(false)}>Tam boy</button>
      </div>
      <label>Modeli döndür<input type="range" min={-180} max={180} value={angle}
        onChange={event=>setAngle(event.currentTarget.valueAsNumber)}/></label>
    </>}
  </section>;
}
