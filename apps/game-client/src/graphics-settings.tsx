import {useSyncExternalStore} from 'react';
import {currentGraphics,qualityNames,watchGraphics,writeGraphics,type Quality} from './graphics';

export function GraphicsSettings() {
  const graphics=useSyncExternalStore(watchGraphics,currentGraphics);
  return <fieldset className="sound-settings"><legend>Grafik</legend>
    <label><span>Kalite</span><select value={graphics.quality} onChange={event=>writeGraphics({...graphics,quality:event.target.value as Quality})}>
      {Object.entries(qualityNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <label><span>Kare hızı</span><select value={graphics.fps} onChange={event=>writeGraphics({...graphics,fps:Number(event.target.value) as 30|60})}>
      <option value={30}>30 FPS (pil dostu)</option><option value={60}>60 FPS</option></select></label>
    <small>Kenar yumuşatma kalite değişince sayfa yenilenince uygulanır. Çözünürlük cihaz yavaşlarsa kendiliğinden düşer, rahatlayınca yükselir.</small>
  </fieldset>;
}
