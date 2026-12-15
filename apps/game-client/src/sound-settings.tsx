import {useState,useSyncExternalStore} from 'react';
import {Icon} from './icons';
import {setSoundLevel,setSoundMuted,soundCategories,soundLevel,soundMuted,watchMuted} from './sound';
import {t as tt} from './i18n';

/** The speaker among the camera buttons: one tap silences the game. */
export function MuteButton() {
  const muted=useSyncExternalStore(watchMuted,soundMuted);
  return <button type="button" className="hud-button" aria-label={muted?'Sesi aç':'Sesi kapat'} aria-pressed={muted} onClick={()=>setSoundMuted(!muted)}><Icon name={muted?'mute':'sound'}/></button>;
}

export function SoundSettings() {
  const [,redraw]=useState(0);
  return <fieldset className="sound-settings"><legend>{tt('se8bff35')}</legend>{soundCategories.map(item=>
    <label key={item.id}><span>{item.label}</span>
      <input type="range" aria-label={`${item.label} sesi`} min="0" max="100" step="10" value={Math.round(soundLevel(item.id)*100)}
        onChange={event=>{setSoundLevel(item.id,Number(event.target.value)/100);redraw(value=>value+1);}}/>
    </label>)}</fieldset>;
}
