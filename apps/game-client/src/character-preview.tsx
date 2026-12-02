import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {person} from './art';

export default function CharacterPreview({look,shirt}:{look:Record<string,string>;shirt:number}) {
  const host=useRef<HTMLDivElement>(null);
  const stage=useRef<{scene:T.Scene;draw:()=>void}>(null);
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
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.domElement.setAttribute('aria-label','Canlı 3B karakter önizlemesi');
    renderer.domElement.setAttribute('role','img');
    element.append(renderer.domElement);

    const scene=new T.Scene();
    const camera=new T.PerspectiveCamera(30,1,.01,20);
    const draw=()=>{
      const {clientWidth:width,clientHeight:height}=element;
      if(!width||!height) return;
      const avatar=scene.getObjectByName('avatar');
      const close=avatar?.userData.close;
      const targetY=close?1.49*(avatar?.scale.y??1):.91;
      camera.position.set(0,targetY+.04,close?1.8:4.6);
      camera.lookAt(0,targetY,0);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
      renderer.setSize(width,height,false);
      renderer.render(scene,camera);
    };
    scene.add(new T.HemisphereLight(0xfff3e0,0x809f8f,2.1));
    const key=new T.DirectionalLight(0xffeed6,2);
    key.position.set(2,3,4);
    scene.add(key);
    stage.current={scene,draw};
    const observer=new ResizeObserver(draw);
    observer.observe(element);
    return ()=>{
      observer.disconnect();
      stage.current=null;
      renderer.dispose();
      renderer.domElement.remove();
    };
  },[]);

  useEffect(()=>{
    const current=stage.current;
    if(!current) return;
    const {group}=person(shirt,false,look);
    group.name='avatar';
    group.userData.close=face;
    group.rotation.y=T.MathUtils.degToRad(angle);
    current.scene.add(group);
    current.draw();
    return ()=>{current.scene.remove(group);};
  },[look,shirt,angle,face]);

  return <section className="character-preview" aria-label="Karakter önizlemesi">
    <div className="character-preview-stage" ref={host}>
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
