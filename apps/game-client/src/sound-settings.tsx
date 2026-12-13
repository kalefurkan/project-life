import {useState} from 'react';
import {setSoundLevel,soundCategories,soundLevel} from './sound';

export function SoundSettings() {
  const [,redraw]=useState(0);
  return <fieldset className="sound-settings"><legend>Ses</legend>{soundCategories.map(item=>
    <label key={item.id}><span>{item.label}</span>
      <input type="range" aria-label={`${item.label} sesi`} min="0" max="100" step="10" value={Math.round(soundLevel(item.id)*100)}
        onChange={event=>{setSoundLevel(item.id,Number(event.target.value)/100);redraw(value=>value+1);}}/>
    </label>)}</fieldset>;
}
