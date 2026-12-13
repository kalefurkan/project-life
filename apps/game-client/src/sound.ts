/** §44: every sound of the game is made here with WebAudio; no audio file is shipped. */
export type SoundCategory='music'|'ambience'|'effects'|'interface';
export type Cue='ui'|'notify'|'done'|'door'|'step'|'run'|'indoorStep'|'hammer'|'saw'|'scan';
export type SoundWorld={outdoor:boolean;night:boolean;market:boolean;traffic:number;building:number;engine:number;rain:number};

export const soundCategories:{id:SoundCategory;label:string;level:number}[]=[
  {id:'music',label:'Ortam müziği',level:.3},
  {id:'ambience',label:'Şehir, kuş, trafik ve yağmur',level:.7},
  {id:'effects',label:'Ayak, kapı, inşaat ve market',level:.8},
  {id:'interface',label:'Arayüz ve bildirimler',level:.7},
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
  // Set at once: notes already scheduled must not be heard either.
  if(output&&audio) {output.gain.cancelScheduledValues(audio.ctx.currentTime);output.gain.value=value?0:1;}
  watchers.forEach(changed=>changed());
}
const key='sound-levels';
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

type Loop='rain'|'engine';
type Audio={ctx:AudioContext;bus:Record<SoundCategory,GainNode>;noise:AudioBuffer;loop:Record<Loop,GainNode>;engine:OscillatorNode};
let audio:Audio|undefined;
let world:SoundWorld={outdoor:true,night:false,market:false,traffic:0,building:0,engine:0,rain:0};

/** What has been heard since the page opened, for the tests: a headless browser has no speaker. */
function heard(name:string) {
  const list=new Set((document.documentElement.dataset.sound??'').split(' ').filter(Boolean));
  if(!list.has(name)) document.documentElement.dataset.sound=[...list,name].join(' ');
}

function tone(to:AudioNode,freq:number,start:number,length:number,peak:number,type:OscillatorType='sine',slide?:number) {
  const {ctx}=audio!, osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,start);
  if(slide) osc.frequency.exponentialRampToValueAtTime(slide,start+length);
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(peak,start+(length>2.2?length/2:Math.min(.012,length/4)));
  gain.gain.exponentialRampToValueAtTime(.0001,start+length);
  osc.connect(gain).connect(to);osc.start(start);osc.stop(start+length+.02);
}

function burst(to:AudioNode,filter:BiquadFilterType,freq:number,start:number,length:number,peak:number,q=1) {
  const {ctx,noise}=audio!, source=ctx.createBufferSource(), band=ctx.createBiquadFilter(), gain=ctx.createGain();
  source.buffer=noise;band.type=filter;band.frequency.value=freq;band.Q.value=q;
  gain.gain.setValueAtTime(peak,start);
  gain.gain.exponentialRampToValueAtTime(.0001,start+length);
  source.connect(band).connect(gain).connect(to);source.start(start,Math.random()*1.5,length+.02);
}

export function play(cue:Cue) {
  if(!audio||muted||audio.ctx.state!=='running') return;
  const now=audio.ctx.currentTime, ui=audio.bus.interface, fx=audio.bus.effects, vary=.9+Math.random()*.2;
  heard(cue);
  switch(cue) {
    case 'ui': tone(ui,660,now,.07,.12,'triangle',880);break;
    case 'notify': tone(ui,784,now,.14,.2);tone(ui,1175,now+.13,.24,.18);break;
    case 'done': [523,659,784,1047].forEach((note,i)=>tone(ui,note,now+i*.11,.32,.18,'triangle'));break;
    case 'door': burst(fx,'lowpass',320,now,.16,.5);burst(fx,'bandpass',2200,now+.2,.05,.16,4);tone(fx,150,now,.18,.14,'sine',90);break;
    case 'step': tone(fx,95*vary,now,.07,.09,'sine',55);burst(fx,'bandpass',1700*vary,now,.025,.025,.8);break;
    case 'run': tone(fx,110*vary,now,.065,.12,'sine',60);burst(fx,'bandpass',2000*vary,now,.03,.04,.8);break;
    case 'indoorStep': tone(fx,150*vary,now,.045,.07,'sine',90);burst(fx,'bandpass',2600*vary,now,.015,.03,1.5);break;
    case 'hammer': tone(fx,210*vary,now,.09,.2,'square',120);burst(fx,'bandpass',2600,now,.04,.25,3);break;
    case 'saw': for(let i=0;i<4;i++) burst(fx,'bandpass',1500+(i%2)*500,now+i*.13,.11,.12,2.5);break;
    case 'scan': tone(fx,1480,now,.09,.08,'square');break;
  }
}

function bed(to:AudioNode,filter:BiquadFilterType,freq:number,q=.7) {
  const {ctx,noise}=audio!, source=ctx.createBufferSource(), band=ctx.createBiquadFilter(), gain=ctx.createGain();
  source.buffer=noise;source.loop=true;band.type=filter;band.frequency.value=freq;band.Q.value=q;gain.gain.value=0;
  source.connect(band).connect(gain).connect(to);source.start(0,Math.random()*1.5);
  return gain;
}

/** The continuous layers follow where the character is; nothing jumps, every change glides. */
export function setSoundWorld(next:SoundWorld) {
  world=next;
  if(!audio) return;
  const {ctx,loop,engine}=audio, set=(node:GainNode,value:number)=>node.gain.setTargetAtTime(value,ctx.currentTime,.4);
  set(loop.rain,next.rain*(next.outdoor?.3:.08));
  set(loop.engine,next.engine?.05+next.engine*.05:0);
  engine.frequency.setTargetAtTime(55+next.engine*95,ctx.currentTime,.1);
  if(next.outdoor) heard('ambience');
}

/**
 * The background tune, written here note by note (nobody else's music): eight bars in C at 80 beats a minute, a plucked
 * chord figure under a melody that asks in the first four bars and answers in the last four. Then two bars rest.
 */
const beat=.75, rest=0;
const harmony=[[48,55,64],[45,52,60],[41,48,57],[43,50,59],[48,55,64],[45,52,60],[41,48,57],[43,50,59]];
/** Per bar: [note, beats]; notes are MIDI numbers, 0 is silence. */
const tune:number[][][]=[
  [[76,1.5],[74,.5],[72,2]],[[69,1],[72,1],[76,2]],[[77,1.5],[76,.5],[72,2]],[[74,3],[rest,1]],
  [[76,1.5],[74,.5],[72,2]],[[69,1],[72,1],[81,2]],[[79,1],[77,1],[76,1],[74,1]],[[72,3],[rest,1]],
];
const pitch=(note:number)=>440*2**((note-69)/12);
function pluck(note:number,start:number,length:number,peak:number) {
  const to=audio!.bus.music;
  tone(to,pitch(note),start,length,peak);
  tone(to,pitch(note)*2,start,length*.4,peak*.18);
}
let bar=0, barAt=0;
function music() {
  if(!audio||audio.ctx.state!=='running'||!levels.music) return;
  const {currentTime}=audio.ctx;
  if(barAt>currentTime+.6) return;
  const start=Math.max(barAt,currentTime+.05), index=bar++%(tune.length+2), chord=harmony[index%harmony.length];
  barAt=start+beat*4;
  heard('music');
  // Root, fifth, third, fifth: one note each beat, ringing into the next.
  [chord[0],chord[1],chord[2],chord[1]].forEach((note,i)=>pluck(note,start+i*beat,beat*2,i?.055:.08));
  let at=start;
  for(const [note,beats] of tune[index]??[]) {if(note!==rest) pluck(note,at,beats*beat*1.3,.1);at+=beats*beat;}
}

/** Birds, hammers and the till are scattered in time, so they never sound like a loop. */
function scatter() {
  if(!audio||audio.ctx.state!=='running') return;
  const {ctx,bus}=audio;
  // A car going by far off: a low soft swell, now and then.
  if(world.outdoor&&Math.random()<world.traffic*.05) {tone(bus.ambience,70+Math.random()*25,ctx.currentTime,2.4,.05,'sine',55);heard('traffic');}
  if(world.outdoor&&!world.night&&!world.rain&&Math.random()<.16) {
    const base=2300+Math.random()*1400, now=ctx.currentTime, notes=2+Math.floor(Math.random()*3);
    for(let i=0;i<notes;i++) tone(bus.ambience,base,now+i*.13,.09,.035,'sine',base*(1.15+Math.random()*.3));
    heard('birds');
  }
  if(world.building&&Math.random()<world.building*.45) play(Math.random()<.75?'hammer':'saw');
  if(world.market&&Math.random()<.1) play('scan');
}

function start() {
  if(audio) {if(audio.ctx.state==='suspended'&&!document.hidden) void audio.ctx.resume();return;}
  const ctx=new AudioContext(), master=ctx.createDynamicsCompressor();
  output=ctx.createGain();output.gain.value=muted?0:1;
  master.connect(output).connect(ctx.destination);
  const bus=Object.fromEntries(soundCategories.map(({id})=>{const gain=ctx.createGain();gain.gain.value=levels[id];gain.connect(master);return [id,gain];})) as Record<SoundCategory,GainNode>;
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate), data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
  const engine=ctx.createOscillator(), muffle=ctx.createBiquadFilter(), engineGain=ctx.createGain();
  engine.type='sawtooth';engine.frequency.value=55;muffle.type='lowpass';muffle.frequency.value=320;engineGain.gain.value=0;
  engine.connect(muffle).connect(engineGain).connect(bus.effects);engine.start();
  audio={ctx,bus,noise,engine,loop:{} as Audio['loop']};
  audio.loop={rain:bed(bus.ambience,'highpass',1800),engine:engineGain};
  void ctx.resume().then(()=>{setSoundWorld(world);music();});
  window.setInterval(music,250);
  window.setInterval(scatter,450);
}

/** Browsers only let sound start after a touch or a key; buttons click from then on. */
export function installSound() {
  const wake=()=>start();
  const click=(event:MouseEvent)=>{start();if((event.target as Element|null)?.closest?.('button,summary')) play('ui');};
  const hide=()=>{if(audio) void (document.hidden?audio.ctx.suspend():audio.ctx.resume());};
  window.addEventListener('pointerdown',wake);
  window.addEventListener('keydown',wake);
  window.addEventListener('click',click,true);
  document.addEventListener('visibilitychange',hide);
  return ()=>{window.removeEventListener('pointerdown',wake);window.removeEventListener('keydown',wake);window.removeEventListener('click',click,true);document.removeEventListener('visibilitychange',hide);};
}
