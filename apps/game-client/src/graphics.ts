/** §43: the graphics choice of this device. Kept on the device; the scene reads it and listens for changes. */
export type Quality='auto'|'low'|'medium'|'high';
export type Graphics={quality:Quality;fps:30|60};
export type Preset={maxRatio:number;shadowSize:number;shadowEvery:number;antialias:boolean};

/** What each level costs. `shadowEvery` is the pause in seconds between two redraws of the sun's shadow map. */
export const presets:Record<Exclude<Quality,'auto'>,Preset>={
  low:{maxRatio:1,shadowSize:512,shadowEvery:.15,antialias:false},
  medium:{maxRatio:1.25,shadowSize:1024,shadowEvery:.066,antialias:true},
  high:{maxRatio:1.5,shadowSize:2048,shadowEvery:.033,antialias:true},
};
export const qualityNames:Record<Quality,string>={auto:'Otomatik',low:'Düşük',medium:'Orta',high:'Yüksek'};
const key='life.graphics', changed='life-graphics';
export const handheld=()=>matchMedia('(pointer:coarse)').matches;

/** Phones and tablets start at 30 frames and medium; computers at 60 and high. */
export const defaults=():Graphics=>({quality:'auto',fps:handheld()?30:60});
export function readGraphics():Graphics {
  const fallback=defaults();
  try {
    const saved=JSON.parse(localStorage.getItem(key)??'null') as Partial<Graphics>|null;
    return {quality:saved?.quality&&saved.quality in qualityNames?saved.quality:fallback.quality,fps:saved?.fps===30||saved?.fps===60?saved.fps:fallback.fps};
  } catch {return fallback;}
}
/** `auto` means medium on a phone and high elsewhere, softened further by the running frame-time check in the scene. */
export const presetOf=(graphics:Graphics):Preset=>presets[graphics.quality==='auto'?handheld()?'medium':'high':graphics.quality];
export function writeGraphics(next:Graphics) {
  try {localStorage.setItem(key,JSON.stringify(next));} catch {/* private mode: the choice lasts until reload */}
  cached=next;window.dispatchEvent(new Event(changed));
}
let cached:Graphics|undefined;
export const currentGraphics=()=>cached??=readGraphics();
export const watchGraphics=(listener:()=>void)=>{window.addEventListener(changed,listener);return ()=>window.removeEventListener(changed,listener);};
