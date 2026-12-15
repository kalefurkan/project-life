/**
 * §44: the sounds of the game are recordings (Oculus Audio Pack 1, CC BY 4.0; Meta Piano, CC0; see credits.ts and
 * ASSET_LICENSES.md). Nothing here is synthesised. The page records which sounds it has played, because a headless
 * browser has no speaker.
 */
export type SoundCategory='music'|'city'|'nature'|'steps'|'construction'|'market'|'notify'|'interface';
export type Cue='ui'|'back'|'error'|'notify'|'done'|'door'|'doorGlass'|'step'|'run'|'indoorStep'|'hammer'|'saw'|'scan';
export type SoundWorld={outdoor:boolean;night:boolean;market:boolean;traffic:number;building:number;engine:number;rain:number};

export const soundCategories:{id:SoundCategory;label:string;level:number}[]=[
  {id:'music',label:'Ortam müziği',level:.3},
  {id:'city',label:'Şehir ve trafik',level:.6},
  {id:'nature',label:'Kuş ve yağmur',level:.7},
  {id:'steps',label:'Ayak ve kapı sesleri',level:.8},
  {id:'construction',label:'İnşaat',level:.7},
  {id:'market',label:'Market',level:.7},
  {id:'notify',label:'Telefon bildirimleri ve görev sesi',level:.7},
  {id:'interface',label:'Arayüz',level:.6},
];
/** One switch silences everything; the levels stay as they were. */
let muted=false;
try {muted=localStorage.getItem('sound-muted')==='1';} catch { /* Only a remembered preference. */ }
let output:GainNode|undefined;
const watchers=new Set<()=>void>();
export const soundMuted=()=>muted;
export const watchMuted=(changed:()=>void)=>{watchers.add(changed);return ()=>{watchers.delete(changed);};};
export function setSoundMuted(value:boolean) {
  muted=value;
  try {localStorage.setItem('sound-muted',value?'1':'0');} catch { /* Only a remembered preference. */ }
  // Set at once: sounds already scheduled must not be heard either.
  if(output&&audio) {output.gain.cancelScheduledValues(audio.ctx.currentTime);output.gain.value=value?0:1;}
  watchers.forEach(changed=>changed());
}
const key='sound-levels-v2';
const levels:Record<SoundCategory,number>=Object.fromEntries(soundCategories.map(item=>[item.id,item.level])) as Record<SoundCategory,number>;
try {
  const saved=JSON.parse(localStorage.getItem(key)??'{}') as Partial<Record<SoundCategory,number>>;
  for(const {id} of soundCategories) if(typeof saved[id]==='number') levels[id]=Math.min(1,Math.max(0,saved[id]!));
} catch { /* Only a remembered preference. */ }

export const soundLevel=(id:SoundCategory)=>levels[id];
export function setSoundLevel(id:SoundCategory,value:number) {
  levels[id]=Math.min(1,Math.max(0,value));
  try {localStorage.setItem(key,JSON.stringify(levels));} catch { /* Only a remembered preference. */ }
  if(audio) audio.bus[id].gain.setTargetAtTime(levels[id],audio.ctx.currentTime,.05);
}

/**
 * The weather nobody sees: it rains in one 20-minute stretch out of five, the same for everyone because it follows the
 * clock, and it fades in and out over the first and last two minutes. It changes sound and a little light, no rule.
 */
export function weather(at=Date.now()) {
  const slot=Math.floor(at/1_200_000);
  const wet=(n:number)=>{const h=Math.imul(n^0x9e3779b9,0x85ebca6b)>>>0;return ((h^(h>>>13))>>>0)%5===0;};
  if(!wet(slot)) return 0;
  const into=(at%1_200_000)/1000;
  return Math.min(1,into/120,(1200-into)/120);
}

// ---- the recordings ---------------------------------------------------------------------------------------------
const files=import.meta.glob('./audio/**/*.ogg',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const url=(name:string)=>Object.entries(files).filter(([path])=>path.split('/').pop()!.startsWith(name+'_')||path.split('/').pop()===name+'.ogg').sort(([a],[b])=>a.localeCompare(b)).map(([,u])=>u);
/** Sets of interchangeable takes, by the pack's own names. */
const sets={
  ui:['UIClick_WoodConfirm_OS'],back:['UIClick_WoodBack_OS'],error:['UIAlert_WoodError_OS'],notify:['UIAlert_Notification_OS'],done:['MUSCStngr_VictoryMallet_OS'],
  doorOpen:['DOORWood_FrontDoorOpen_OS'],doorClose:['DOORWood_FrontDoorClose_OS'],glassOpen:['DOORGlas_GlassDoorOpen_OS'],glassClose:['DOORGlas_GlassDoorClose_OS'],
  step:['FEETHmn_ShoeConcreteWalk_OS'],run:['FEETHmn_ShoeConcreteRun_OS'],indoorStep:['FEETHmn_ShoeWoodWalk_OS'],
  hammer:['METLImpt_HammerAnvil_OS'],saw:['TOOLPowr_CircularSaw_OS','TOOLHand_WoodCutSaw_OS'],tool:['TOOLPowr_PowerTool_OS'],
  coin:['OBJCoin_CoinDrop_OS'],bag:['OBJBag_KnapsackNylonOpen_OS'],birds:['AMBForst_ForestBirds_OS'],
} as const;
const loops={
  city:'AMBUrbn_CityEuroDaytime_LOOP_01',night:'AMBForst_Night_LOOP_01',rain:'RAIN_CityRain_LOOP_01',site:'AMBCnst_ConstructionSiteMedium_LOOP_01',
  crowd:'CRWDConv_Restaurant_LOOP_01',engineSlow:'VEHCar_CarEngineSlow_LOOP_01',engineFast:'VEHCar_CarEngineHigh_LOOP_01',
} as const;
type Loop=keyof typeof loops;
type SetName=keyof typeof sets;
type Audio={ctx:AudioContext;bus:Record<SoundCategory,GainNode>;takes:Partial<Record<SetName,AudioBuffer[]>>;loop:Partial<Record<Loop,GainNode>>;piano:Map<number,AudioBuffer>};
let audio:Audio|undefined;
let world:SoundWorld={outdoor:true,night:false,market:false,traffic:0,building:0,engine:0,rain:0};

function heard(name:string) {
  const list=new Set((document.documentElement.dataset.sound??'').split(' ').filter(Boolean));
  if(!list.has(name)) document.documentElement.dataset.sound=[...list,name].join(' ');
}
async function decode(ctx:AudioContext,address:string) {
  const response=await fetch(address);
  if(!response.ok) throw new Error('sound '+response.status);
  return ctx.decodeAudioData(await response.arrayBuffer());
}
const pick=<T>(list:readonly T[]|undefined)=>list?.length?list[Math.floor(Math.random()*list.length)]:undefined;

/** A short recording, once, a little different each time. */
function shot(set:SetName,bus:SoundCategory,peak=1,at=0,detune=.06) {
  const a=audio, buffer=a&&pick(a.takes[set]);
  if(!a||!buffer) return false;
  const source=a.ctx.createBufferSource(), gain=a.ctx.createGain();
  source.buffer=buffer;source.playbackRate.value=1+(Math.random()*2-1)*detune;gain.gain.value=peak;
  source.connect(gain).connect(a.bus[bus]);source.start(a.ctx.currentTime+at);
  return true;
}

export function play(cue:Cue) {
  if(!audio||muted||audio.ctx.state!=='running') return;
  let ok=false;
  switch(cue) {
    case 'ui': ok=shot('ui','interface',.8);break;
    case 'back': ok=shot('back','interface',.8);break;
    case 'error': ok=shot('error','interface',.8);break;
    case 'notify': ok=shot('notify','notify',.9);break;
    case 'done': ok=shot('done','notify',.9,0,0);break;
    case 'door': ok=shot('doorOpen','steps',.9,0,.03);shot('doorClose','steps',.8,.55,.03);break;
    case 'doorGlass': ok=shot('glassOpen','steps',.9,0,.03);shot('glassClose','steps',.8,.7,.03);break;
    case 'step': ok=shot('step','steps',.5,0,.1);break;
    case 'run': ok=shot('run','steps',.55,0,.1);break;
    case 'indoorStep': ok=shot('indoorStep','steps',.5,0,.1);break;
    case 'hammer': ok=shot('hammer','construction',.6);break;
    case 'saw': ok=shot(Math.random()<.5?'saw':'tool','construction',.5);break;
    case 'scan': ok=shot(Math.random()<.6?'coin':'bag','market',.6);break;
  }
  if(ok) heard(cue);
}

/** A recording that goes on and on: it runs at gain zero until the world asks for it. */
function startLoop(a:Audio,name:Loop,bus:SoundCategory,buffer:AudioBuffer) {
  const source=a.ctx.createBufferSource(), gain=a.ctx.createGain();
  source.buffer=buffer;source.loop=true;gain.gain.value=0;
  source.connect(gain).connect(a.bus[bus]);source.start(0,Math.random()*buffer.duration);
  a.loop[name]=gain;
}

/** The continuous layers follow where the character is; nothing jumps, every change glides. */
export function setSoundWorld(next:SoundWorld) {
  world=next;
  if(!audio) return;
  const {ctx,loop}=audio, set=(node:GainNode|undefined,value:number)=>node?.gain.setTargetAtTime(value,ctx.currentTime,.5);
  const day=next.outdoor&&!next.night;
  set(loop.city,next.outdoor?.15+next.traffic*.5:0);
  set(loop.night,next.outdoor&&next.night?.5:0);
  set(loop.rain,next.rain*(next.outdoor?.75:.2));
  set(loop.site,next.building*.8);
  set(loop.crowd,next.market?.35:0);
  set(loop.engineSlow,next.engine?(1-Math.min(1,next.engine))*.55+.15:0);
  set(loop.engineFast,next.engine>.3?Math.min(1,(next.engine-.3)/.7)*.6:0);
  if(loop.city&&next.outdoor) heard('ambience');
  if(loop.city&&day&&next.traffic>0) heard('traffic');
  if(loop.rain&&next.rain>.05) heard('rain');
}

// ---- music: a tune written note by note, played on recorded piano ----------------------------------------------------
const beat=.75, rest=0;
const harmony=[[48,55,64],[45,52,60],[41,48,57],[43,50,59],[48,55,64],[45,52,60],[41,48,57],[43,50,59]];
/** Per bar: [note, beats]; notes are MIDI numbers, 0 is silence. */
const tune:number[][][]=[
  [[76,1.5],[74,.5],[72,2]],[[69,1],[72,1],[76,2]],[[77,1.5],[76,.5],[72,2]],[[74,3],[rest,1]],
  [[76,1.5],[74,.5],[72,2]],[[69,1],[72,1],[81,2]],[[79,1],[77,1],[76,1],[74,1]],[[72,3],[rest,1]],
];
/** The recorded keys (MIDI numbers); the notes in between are the nearest key, shifted. */
const keys:Record<string,number>={F2:41,G2:43,A2:45,C3:48,D3:50,E3:52,G3:55,A3:57,B3:59,C4:60,E4:64,A4:69,C5:72,D5:74,E5:76,F5:77,G5:79,A5:81};
function pluck(note:number,start:number,length:number,peak:number) {
  const a=audio!;
  let nearest=-1;
  for(const midi of a.piano.keys()) if(nearest<0||Math.abs(midi-note)<Math.abs(nearest-note)) nearest=midi;
  const buffer=a.piano.get(nearest);
  if(!buffer) return;
  const source=a.ctx.createBufferSource(), gain=a.ctx.createGain();
  source.buffer=buffer;source.playbackRate.value=2**((note-nearest)/12);
  gain.gain.setValueAtTime(peak,start);gain.gain.setTargetAtTime(0,start+Math.max(.2,length),.25);
  source.connect(gain).connect(a.bus.music);source.start(start);source.stop(start+length+1.6);
}
let bar=0, barAt=0;
function music() {
  if(!audio||audio.ctx.state!=='running'||!levels.music||!audio.piano.size) return;
  const {currentTime}=audio.ctx;
  if(barAt>currentTime+.6) return;
  const start=Math.max(barAt,currentTime+.05), index=bar++%(tune.length+2), chord=harmony[index%harmony.length];
  barAt=start+beat*4;
  heard('music');
  // Root, fifth, third, fifth: one note each beat, ringing into the next.
  [chord[0],chord[1],chord[2],chord[1]].forEach((note,i)=>pluck(note,start+i*beat,beat*2,i?.35:.5));
  let at=start;
  for(const [note,beats] of tune[index]??[]) {if(note!==rest) pluck(note,at,beats*beat*1.3,.55);at+=beats*beat;}
}

/** Birds, hammers and the till are scattered in time, so they never sound like a loop. */
function scatter() {
  if(!audio||audio.ctx.state!=='running') return;
  if(world.outdoor&&!world.night&&world.rain<.2&&Math.random()<.12&&shot('birds','nature',.7,0,.03)) heard('birds');
  if(world.building&&Math.random()<world.building*.35) play(Math.random()<.6?'hammer':'saw');
  if(world.market&&Math.random()<.08) play('scan');
}

async function load(a:Audio) {
  // What is heard first comes first: clicks and steps, then the beds, then the tools and the piano.
  const order:SetName[]=['ui','back','error','notify','done','step','run','indoorStep','doorOpen','doorClose','glassOpen','glassClose','birds','hammer','saw','tool','coin','bag'];
  const fetched=async(set:SetName)=>{try {a.takes[set]=(await Promise.all(sets[set].flatMap(name=>url(name)).map(address=>decode(a.ctx,address))));} catch { /* A sound that cannot load stays silent. */ }};
  for(const set of order) await fetched(set);
  for(const [name,bus] of [['city','city'],['night','city'],['rain','nature'],['site','construction'],['crowd','market'],['engineSlow','city'],['engineFast','city']] as [Loop,SoundCategory][]) {
    try {startLoop(a,name,bus,await decode(a.ctx,url(loops[name])[0] ?? ''));setSoundWorld(world);} catch { /* Silent. */ }
  }
  for(const [note,midi] of Object.entries(keys)) {
    try {const address=Object.entries(files).find(([path])=>path.endsWith(`INSPiano_Vel02_${note}_01.ogg`))?.[1];if(address) a.piano.set(midi,await decode(a.ctx,address));} catch { /* Silent. */ }
  }
  music();
}

function start() {
  if(audio) {if(audio.ctx.state==='suspended'&&!document.hidden) void audio.ctx.resume();return;}
  const ctx=new AudioContext(), master=ctx.createDynamicsCompressor();
  output=ctx.createGain();output.gain.value=muted?0:1;
  master.connect(output).connect(ctx.destination);
  const bus=Object.fromEntries(soundCategories.map(({id})=>{const gain=ctx.createGain();gain.gain.value=levels[id];gain.connect(master);return [id,gain];})) as Record<SoundCategory,GainNode>;
  const a:Audio=audio={ctx,bus,takes:{},loop:{},piano:new Map()};
  void ctx.resume().then(()=>void load(a));
  window.setInterval(music,250);
  window.setInterval(scatter,450);
}

/** Browsers only let sound start after a touch or a key; buttons click from then on. */
export function installSound() {
  const wake=()=>start();
  const click=(event:MouseEvent)=>{start();if((event.target as Element|null)?.closest?.('button,summary')) play('ui');};
  const hide=()=>{if(audio) void (document.hidden?audio.ctx.suspend():audio.ctx.resume());};
  const sleep=()=>{if(audio) void audio.ctx.suspend();}, wakeUp=()=>{if(audio&&!document.hidden) void audio.ctx.resume();};
  window.addEventListener('pointerdown',wake);
  window.addEventListener('keydown',wake);
  window.addEventListener('click',click,true);
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('life-background',sleep);window.addEventListener('life-foreground',wakeUp);
  return ()=>{window.removeEventListener('pointerdown',wake);window.removeEventListener('keydown',wake);window.removeEventListener('click',click,true);document.removeEventListener('visibilitychange',hide);window.removeEventListener('life-background',sleep);window.removeEventListener('life-foreground',wakeUp);};
}
