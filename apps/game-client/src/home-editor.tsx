import {useState} from 'react';
import {furniture,propertyRules} from '@life/game-config';
import type {HomeInside,PropertyCommand} from '@life/shared';
import {homeFinishes,homeGrid,pieceProblem} from '@life/world-system';
import {AccountError,submitAccount} from './account';
import {t as tt} from './i18n';
import {formatBalance} from './life';

const problems:Record<string,string>={PIECE_LIMIT:'Bu parçadan en fazla üç tane olur.',PIECE_OUTSIDE:'Oraya sığmıyor.',PIECE_BLOCKED:'Orada başka bir şey var.',PIECE_DOORWAY:'Kapının ve geçitlerin önü boş kalmalı.'};

/**
 * §31: the owner (or the tenant living there) moves the furniture of the home on a grid and turns it, and picks the wall
 * colour and the floor. It stays open beside the room, so every step can be seen; the server checks each move.
 */
export function HomeEditor({home,step,onSelect,onChange,onClose}:{home:HomeInside;step:(dx:number,dz:number)=>{x:number;z:number};
  onSelect:(slot:string|undefined)=>void;onChange:()=>Promise<void>;onClose:()=>void}) {
  const [chosen,setChosen]=useState(home.pieces[0]?.slot);
  const [note,setNote]=useState(''), [busy,setBusy]=useState(false);
  const piece=home.pieces.find(item=>item.slot===chosen);
  const send=(command:PropertyCommand,done='')=>{
    setBusy(true);setNote('');
    submitAccount('property/action',command).then(()=>onChange()).then(()=>setNote(done))
      .catch(error=>setNote(error instanceof AccountError?problems[error.code]??error.message:'Yapılamadı.')).finally(()=>setBusy(false));
  };
  const move=(dx:number,dz:number)=>{
    if(!piece) return;
    const d=step(dx,dz);
    send({kind:'arrange',id:home.id,slot:piece.slot,x:piece.x+d.x*homeGrid,z:piece.z+d.z*homeGrid,rot:piece.rot});
  };
  /** Turning against a wall would not fit: the piece slides to the nearest spot where the turned piece does. */
  const turn=()=>{
    if(!piece) return;
    const rot=(piece.rot+1)%4, others=home.pieces.filter(item=>item.slot!==piece.slot);
    for(let ring=0;ring<=8;ring++) for(let i=-ring;i<=ring;i++) for(let j=-ring;j<=ring;j++) {
      if(Math.max(Math.abs(i),Math.abs(j))!==ring) continue;
      const at={item:piece.item,x:piece.x+i*homeGrid,z:piece.z+j*homeGrid,rot};
      if(!pieceProblem(home.type,at,others)) return send({kind:'arrange',id:home.id,slot:piece.slot,x:at.x,z:at.z,rot});
    }
    setNote('Döndürünce sığacağı bir yer yok.');
  };
  const pick=(slot:string)=>{setChosen(slot);onSelect(slot);};
  return <aside className="home-editor" aria-label={tt('s7eff37f')}>
    <header><strong>{tt('sf70209c')}</strong><button type="button" className="account-secondary" onClick={onClose}>{tt('s7d78dcb')}</button></header>
    {home.pieces.length?<>
      <label>Mobilya<select value={chosen} onChange={event=>pick(event.target.value)}>
        {home.pieces.map(item=><option key={item.slot} value={item.slot}>{furniture[item.item]?.name??item.item}</option>)}
      </select></label>
      <div className="home-editor-pad" role="group" aria-label={tt('se7d3aa4')}>
        <span/><button type="button" aria-label={tt('s59e4751')} disabled={busy} onClick={()=>move(0,-1)}>↑</button><span/>
        <button type="button" aria-label={tt('s3b653c6')} disabled={busy} onClick={()=>move(-1,0)}>←</button>
        <button type="button" aria-label={tt('s3868d97')} disabled={busy||!piece} onClick={turn}>⟳</button>
        <button type="button" aria-label={tt('s28d6dde')} disabled={busy} onClick={()=>move(1,0)}>→</button>
        <span/><button type="button" aria-label={tt('s93776f6')} disabled={busy} onClick={()=>move(0,1)}>↓</button><span/>
      </div>
      <button type="button" className="account-secondary" disabled={busy||!piece} onClick={()=>{if(piece) send({kind:'remove_piece',id:home.id,slot:piece.slot},'Mobilya kaldırıldı.');}}>Mobilyayı kaldır{piece&&furniture[piece.item]&&!furniture[piece.item].premium?` (iade ₺ ${formatBalance(Math.round(furniture[piece.item].priceMinor*propertyRules.pieceRefund))})`:''}</button>
    </>:<small>{tt('s8c0168d')}</small>}
    <label>Duvar rengi<select value={home.wall} disabled={busy} onChange={event=>send({kind:'finish',id:home.id,wall:Number(event.target.value),floor:home.floor},'Duvarlar boyandı.')}>
      {homeFinishes.wallNames.map((name,index)=><option key={name} value={index}>{name}</option>)}
    </select></label>
    <label>Zemin<select value={home.floor} disabled={busy} onChange={event=>send({kind:'finish',id:home.id,wall:home.wall,floor:Number(event.target.value)},'Zemin değişti.')}>
      {homeFinishes.floorNames.map((name,index)=><option key={name} value={index}>{name}</option>)}
    </select></label>
    {note&&<small role="status">{note}</small>}
  </aside>;
}
