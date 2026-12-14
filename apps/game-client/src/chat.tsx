import {useEffect,useState} from 'react';
import {chatProblem,cityChatRules,tidyChat} from '@life/game-config';
import type {CityChatChannel,CityChatMessage,SocialCommand,SocialState,Zone} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {Conversation,FriendList,GroupList,EventList,type EventAct,type GroupAct,PlayerCard,type Act,type Chosen} from './friends';

export function ChatPanel({view='chat',adult,self,area,onWalk,messages,connected,error,send}:{view?:'chat'|'friends';
  adult:boolean;self:string;area:string;
  onWalk:(zone:Zone,at?:{x:number;z:number})=>void;
  messages:CityChatMessage[];connected:boolean;error:string;
  send:(channel:CityChatChannel,line:number|string)=>void;
}) {
  const [channel,setChannel]=useState<CityChatChannel>(adult?'general':'nearby');
  const [phrase,setPhrase]=useState(0);
  const [social,setSocial]=useState<SocialState>();
  const [chosen,setChosen]=useState<{id:string;name:string}>();
  const [writing,setWriting]=useState<Chosen>();
  const [note,setNote]=useState('');
  const [draft,setDraft]=useState('');
  const [refused,setRefused]=useState('');
  // Requests and new messages arrive while the panel is open.
  useEffect(()=>{
    const abort=new AbortController();
    const load=()=>request<SocialState>('social',{signal:abort.signal}).then(next=>{
      // An unchanged answer keeps the same object, so the open card does not reload every few seconds.
      if(!abort.signal.aborted) setSocial(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
    }).catch(()=>undefined);
    void load();
    const timer=window.setInterval(()=>void load(),5000);
    return ()=>{abort.abort();window.clearInterval(timer);};
  },[]);
  const act:Act=(command,done)=>submitAccount<SocialState>('social/action',command)
    .then(next=>{setSocial(next);setNote(done);return true;})
    .catch(failure=>{setNote(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.');return false;});
  const group:GroupAct=(command,done)=>submitAccount<SocialState>('social/group',command)
    .then(next=>{setSocial(next);setNote(done);return true;})
    .catch(failure=>{setNote(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.');return false;});
  const event:EventAct=(command,done)=>submitAccount<SocialState>('social/event',command)
    .then(next=>{setSocial(next);setNote(done);return true;})
    .catch(failure=>{setNote(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.');return false;});
  // A channel one has left falls back to the street.
  const channels=social?.channels??[];
  const current=channel==='general'||channel==='nearby'||!social||channels.some(item=>item.key===channel)?channel:'nearby';
  const card=(player:Chosen)=>{setChosen({id:player.id,name:player.name});setWriting(undefined);setNote('');};
  const write=(player:Chosen)=>{setWriting({id:player.id,name:player.name});setChosen(undefined);setNote('');};
  const blocked=new Set(social?.blocked.map(item=>item.id));
  return <div className="company-form">
    {view==='chat'&&<><label>Kanal<select value={current} onChange={event=>setChannel(event.target.value as CityChatChannel)}>
      <option value="general">Genel</option><option value="nearby">Yakınlık</option>
      {channels.map(item=><option value={item.key} key={item.key}>{item.label}</option>)}
    </select></label>
    <ul className="chat-history" role="log" aria-label="Sohbet mesajları">
      {messages.filter(message=>message.channel===current&&!blocked.has(message.from)).map(message=>
        <li key={message.id}>{message.from===self?<strong>{message.name}</strong>
          :<button type="button" className="chat-name" aria-label={`${message.name} için seçenekler`} onClick={()=>card({id:message.from,name:message.name})}>{message.name}</button>} {message.text}</li>)}
    </ul></>}
    {chosen&&<PlayerCard player={chosen} social={social} act={act} onWrite={()=>write(chosen)} onClose={()=>{setChosen(undefined);setNote('');}}/>}
    {writing&&<Conversation key={writing.id} friend={writing} adult={adult} act={act} onClose={()=>setWriting(undefined)}/>}
    {social&&<FriendList social={social} onCard={card} onWrite={write}/>}
    {social&&<GroupList social={social} adult={adult} act={group}/>}
    {social&&<EventList social={social} adult={adult} area={area} act={event} onWalk={onWalk}/>}
    {note&&<p role="status">{note}</p>}
    {view==='chat'&&<><form className="company-form" onSubmit={event=>{event.preventDefault();send(current,phrase);}}>
      <label>Hazır mesaj<select value={phrase} onChange={event=>setPhrase(Number(event.target.value))}>
        {cityChatRules.phrases.map((text,index)=><option value={index} key={text}>{text}</option>)}
      </select></label>
      {current==='general'&&!adult&&<p>18 yaşından küçük karakterler yalnızca yakınlık kanalında yazabilir.</p>}
      <button className="account-primary" disabled={!connected||(current==='general'&&!adult)}>Gönder</button>
    </form>
    {adult?<form className="company-form" onSubmit={event=>{
      event.preventDefault();
      const line=tidyChat(draft),problem=chatProblem(line);
      // Refused here with the same rule the server applies, so the text stays in the box for a correction.
      setRefused(problem??'');
      if(!problem) {send(current,line);setDraft('');}
    }}>
      <label>Mesajın<input value={draft} maxLength={cityChatRules.textMax} autoComplete="off" onChange={event=>{setDraft(event.target.value);setRefused('');}}/></label>
      <small>Yalnızca 18 yaşından büyükler okur. Telefon, e-posta, bağlantı ve sosyal medya hesabı paylaşılamaz.</small>
      {refused&&<p role="alert">{refused}</p>}
      <button className="account-primary" disabled={!connected||!draft.trim()}>İlet</button>
    </form>:<p>Serbest yazı 18 yaşından büyük karakterlere açık.</p>}
    {social?.mutedUntil&&<p role="alert">Hakkındaki şikâyetler nedeniyle {new Date(social.mutedUntil).toLocaleString('tr-TR')} tarihine kadar mesaj gönderemezsin.</p>}
    {social&&social.blocked.length>0&&<details><summary>Engellediklerin ({social.blocked.length})</summary>
      {social.blocked.map(item=><div className="product-row" key={item.id}><strong>{item.name}</strong>
        <button type="button" className="account-secondary" aria-label={`${item.name} engelini kaldır`} onClick={()=>act({kind:'unblock',target:item.id},`${item.name} engeli kaldırıldı.`)}>Engeli kaldır</button></div>)}
    </details>}
    {!connected&&<p role="status">Şehir odasına bağlanınca sohbet açılır.</p>}
    {error&&<p role="alert">{error}</p>}</>}
  </div>;
}
