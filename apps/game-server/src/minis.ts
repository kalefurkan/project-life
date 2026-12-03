import {randomInt} from 'node:crypto';
import type {Mini} from '@life/game-config';
import type {MiniView} from '@life/shared';

/** What a mini task asks (the client sees `view`) and what is right (kept here). `minMs` is faster than a person can answer. */
export type MiniTask={kind:Mini;view:MiniView;answer:number[];minMs:number};
const pick=<T,>(list:readonly T[])=>list[randomInt(list.length)];
function shuffle<T>(list:readonly T[]) {
  const out=[...list];
  for(let i=out.length-1;i>0;i--) {const j=randomInt(i+1);[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
type Round={text:string;right:string;wrong:readonly string[]};
function rounds(kind:Mini,title:string,list:Round[]):MiniTask {
  const asked=list.map(({text,right,wrong})=>({text,options:shuffle([right,...shuffle(wrong.filter(item=>item!==right)).slice(0,3)]),right}));
  return {kind,view:{type:'pick',title,rounds:asked.map(({text,options})=>({text,options}))},answer:asked.map(item=>item.options.indexOf(item.right)),minMs:700*list.length};
}
function order(kind:Mini,title:string,list:readonly string[]):MiniTask {
  let items=shuffle(list);
  while(items.every((item,i)=>item===list[i])) items=shuffle(list);
  return {kind,view:{type:'order',title,items},answer:list.map(item=>items.indexOf(item)),minMs:400*list.length};
}
/** Cells of a square board: in the numbered order, or all of a pattern. */
function grid(kind:Mini,title:string,count:number,mode:'path'|'copy',size=4):MiniTask {
  const cells=shuffle(Array.from({length:size*size},(_,i)=>i)).slice(0,count);
  if(mode==='copy') cells.sort((a,b)=>a-b);
  return {kind,view:{type:'grid',title,size,mode,cells},answer:cells,minMs:250*count};
}
const goods={'İçecek':['Süt','Su','Meyve suyu','Ayran'],'Meyve ve sebze':['Elma','Domates','Muz','Salatalık'],'Kuru gıda':['Pirinç','Makarna','Mercimek','Un'],'Temizlik':['Sabun','Deterjan','Sünger','Çamaşır suyu']} as const;
const guests=[['Merhaba, saat üç için randevum vardı.','Hoş geldiniz, buyurun oturun.'],['İlk kez geliyorum, biraz çekiniyorum.','Rahat olun, önce ne istediğinizi konuşalım.'],['Çok bekledim, acelem var.','Beklettiğim için özür dilerim, hemen başlıyorum.']] as const;
const rude=['Başka yere gidin.','Beni ilgilendirmez.','Sonra konuşuruz.','Siz bilirsiniz, bekleyin.'];
const hair=[['Yanlar çok kısa, üst uzun olsun.','Yanları kısa model'],['Hiç uğraşmak istemiyorum, hepsi kısacık olsun.','Üç numara'],['Sadece uçlarından alalım.','Uçlardan düzeltme'],['Uzun kalsın, katlı görünsün.','Katlı kesim']] as const;
const bugs=[
  {lines:['let toplam = 0','for (const n of sayilar) {','  toplam = n','}','yaz(toplam)'],bad:2,ask:'Sayılar toplanmalı'},
  {lines:['const yas = 20','if (yas < 18) {','  yaz("Yetişkin")','}','yaz("Bitti")'],bad:1,ask:'18 ve üstü için “Yetişkin” yazmalı'},
  {lines:['let i = 0','while (i < 3) {','  yaz(i)','  i = i - 1','}'],bad:3,ask:'0, 1, 2 yazıp durmalı'},
  {lines:['const a = 4','const b = 6','const ort = a + b / 2','yaz(ort)'],bad:2,ask:'Ortalama bulunmalı'},
];
const plans=[['İhtiyacı dinle','Plan yap','İşi yap','Dene','Teslim et'],['Ölçü al','Çizimi yap','Malzemeyi seç','Parçaları kur','Son kontrolü yap']];
const mixes=[['Malzemeyi tart','Karıştır','Bekle','Kontrol et','Teslim et'],['Yeri hazırla','Malzemeyi koy','Karıştır','Şekil ver','Bitir']];
const incidents=[['İki kişi yüksek sesle tartışıyor.','Araya gir, ikisini ayrı ayrı dinle'],['Bir çocuk ailesini kaybetmiş.','Yanında kal, ailesini ara'],['Yaşlı biri düşmüş.','Ambulans çağır, yanında bekle'],['Kaldırımda sahipsiz bir çanta var.','Çevreyi boşalt, ekibe haber ver']] as const;
const people=['Ayşe','Mert','Derya','Kaan','Selin','Umut'], places=['park','market','meydan','durak','okul'], hours=['09.00','11.30','14.00','16.15','19.45'];

export function makeMini(kind:Mini):MiniTask {
  switch(kind) {
    case 'greet': return rounds(kind,'Müşteriye en uygun yanıtı ver',shuffle(guests).slice(0,2).map(([text,right])=>({text,right,wrong:rude})));
    case 'hair': return rounds(kind,'Müşterinin istediği modeli seç',shuffle(hair).slice(0,2).map(([text,right])=>({text,right,wrong:hair.map(item=>item[1])})));
    case 'cut': return grid(kind,'Makası numara sırasıyla gezdir',7,'path');
    case 'path': return grid(kind,'Noktaları numara sırasıyla bağla',6,'path');
    case 'wall': return grid(kind,'Aynı deseni boş alana kur',6,'copy');
    case 'cash': {
      const due=randomInt(12,90), paid=due<50&&randomInt(2)?50:100;
      return {kind,view:{type:'cash',title:`Tutar ₺ ${due}. Müşteri ₺ ${paid} verdi. Para üstünü hazırla.`,notes:[20,10,5,1]},answer:[paid-due],minMs:900};
    }
    case 'sort': return rounds(kind,'Ürün hangi rafa gider?',shuffle(Object.entries(goods)).slice(0,3).map(([shelf,list])=>({text:pick(list),right:shelf,wrong:Object.keys(goods)})));
    case 'stock': {
      const all=Object.values(goods).flat();
      return rounds(kind,'Listede olup rafta olmayan ürünü bul',[0,1].map(()=>{
        const list=shuffle(all).slice(0,4), missing=pick(list);
        return {text:`Liste: ${list.join(', ')}. Raf: ${shuffle(list.filter(item=>item!==missing)).join(', ')}.`,right:missing,wrong:list};
      }));
    }
    case 'count': return rounds(kind,'Kolileri say',[0,1].map(()=>{
      const n=randomInt(7,19);
      return {text:'📦'.repeat(n),right:String(n),wrong:[n-2,n-1,n+1,n+2].map(String)};
    }));
    case 'map': {
      const rows=shuffle(['Çınar Sokak','Ihlamur Sokak','Meşe Sokak','Gül Sokak']), row=randomInt(4), col=randomInt(4);
      return {kind,view:{type:'grid',title:`${rows[row]} No: ${col*2+1}`,size:4,mode:'find',cells:[],rows,cols:['1','3','5','7']},answer:[row*4+col],minMs:600};
    }
    case 'mix': return order(kind,'Adımları doğru sıraya koy',pick(mixes));
    case 'project': return order(kind,'İşi doğru sıraya koy',pick(plans));
    case 'logic': return rounds(kind,'Dizide sıradaki sayı hangisi?',[0,1].map(i=>{
      const start=randomInt(1,9), step=randomInt(2,7), list=Array.from({length:5},(_,j)=>i?start*2**j:start+step*j), right=list[4];
      return {text:list.slice(0,4).join(', ')+', ?',right:String(right),wrong:[right-step,right+step,right+1,right-1].map(String)};
    }));
    case 'bug': {const {lines,bad,ask}=pick(bugs);return {kind,view:{type:'pick',title:'Hatalı satırı bul',rounds:[{text:ask,options:lines,code:true}]},answer:[bad],minMs:1200};}
    case 'incident': return rounds(kind,'En doğru müdahaleyi seç',shuffle(incidents).slice(0,2).map(([text,right])=>({text,right,wrong:incidents.map(item=>item[1])})));
    case 'report': {
      const who=pick(people), where=pick(places), when=pick(hours), text=`Not: ${who}, saat ${when} civarında geldi. Konu: ${where}.`;
      return rounds(kind,'Notu okuyup kaydı doldur',[{text:text+' Gelen kim?',right:who,wrong:people},{text:text+' Saat kaç?',right:when,wrong:hours},{text:text+' Konu ne?',right:where,wrong:places}]);
    }
    case 'traffic': return rounds(kind,'En kalabalık yöne yol ver',[0,1,2].map(()=>{
      const ways=shuffle(['Kuzey','Güney','Doğu','Batı']), queue=shuffle([1,2,3,4,5,6]).slice(0,4);
      return {text:ways.map((way,i)=>`${way}: ${'🚗'.repeat(queue[i])}`).join('\n'),right:ways[queue.indexOf(Math.max(...queue))],wrong:ways};
    }));
  }
}
export function solves(task:MiniTask,answer:number[]) {
  if(task.view.type==='cash') return answer.reduce((a,b)=>a+b,0)===task.answer[0]&&answer.every(note=>(task.view as {notes:number[]}).notes.includes(note));
  const given=task.kind==='wall'?[...answer].sort((a,b)=>a-b):answer;
  return given.length===task.answer.length&&given.every((value,i)=>value===task.answer[i]);
}
