import {useEffect,useState} from 'react';
import {chatProblem,cityChatRules,moderationRules,tidyChat,type ReportReason} from '@life/game-config';
import type {CityChatChannel,CityChatMessage,SocialCommand,SocialState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

export function ChatPanel({adult,self,messages,connected,error,send}:{
  adult:boolean;self:string;
  messages:CityChatMessage[];connected:boolean;error:string;
  send:(channel:CityChatChannel,line:number|string)=>void;
}) {
  const [channel,setChannel]=useState<CityChatChannel>(adult?'general':'nearby');
  const [phrase,setPhrase]=useState(0);
  const [social,setSocial]=useState<SocialState>();
  const [chosen,setChosen]=useState<{id:string;name:string}>();
  const [reason,setReason]=useState<ReportReason>('harassment');
  const [note,setNote]=useState('');
  const [draft,setDraft]=useState('');
  const [refused,setRefused]=useState('');
  useEffect(()=>{
    const abort=new AbortController();
    request<SocialState>('social',{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) setSocial(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  const act=(command:SocialCommand,done:string)=>submitAccount<SocialState>('social/action',command)
    .then(next=>{setSocial(next);setNote(done);})
    .catch(failure=>setNote(failure instanceof AccountError?failure.message:'İşlem tamamlanamadı.'));
  const blocked=new Set(social?.blocked.map(item=>item.id));
  return <div className="company-form">
    <label>Kanal<select value={channel} onChange={event=>setChannel(event.target.value==='nearby'?'nearby':'general')}>
      <option value="general">Genel</option><option value="nearby">Yakınlık</option>
    </select></label>
    <ul className="chat-history" role="log" aria-label="Sohbet mesajları">
      {messages.filter(message=>message.channel===channel&&!blocked.has(message.from)).map(message=>
        <li key={message.id}>{message.from===self?<strong>{message.name}</strong>
          :<button type="button" className="chat-name" aria-label={`${message.name} için seçenekler`} onClick={()=>{setChosen({id:message.from,name:message.name});setNote('');}}>{message.name}</button>} {message.text}</li>)}
    </ul>
    {chosen&&<section className="shift-task" aria-label="Oyuncu seçenekleri">
      <strong>{chosen.name}</strong>
      {blocked.has(chosen.id)?<small>Engellendi. Mesajları birbirinize ulaşmaz.</small>
        :<button type="button" className="account-secondary" onClick={()=>act({kind:'block',target:chosen.id},`${chosen.name} engellendi.`)}>Engelle</button>}
      <label>Şikâyet nedeni<select value={reason} onChange={event=>setReason(event.target.value as ReportReason)}>
        {Object.entries(moderationRules.reasons).map(([id,label])=><option value={id} key={id}>{label}</option>)}
      </select></label>
      <button type="button" className="account-secondary" onClick={()=>act({kind:'report',target:chosen.id,reason},'Şikâyetin, sana ulaşan mesajlarla birlikte yöneticiye gönderildi.')}>Şikâyet et</button>
      <button type="button" className="account-secondary" onClick={()=>{setChosen(undefined);setNote('');}}>Vazgeç</button>
    </section>}
    {note&&<p role="status">{note}</p>}
    <form className="company-form" onSubmit={event=>{event.preventDefault();send(channel,phrase);}}>
      <label>Hazır mesaj<select value={phrase} onChange={event=>setPhrase(Number(event.target.value))}>
        {cityChatRules.phrases.map((text,index)=><option value={index} key={text}>{text}</option>)}
      </select></label>
      {channel==='general'&&!adult&&<p>18 yaşından küçük karakterler yalnızca yakınlık kanalında yazabilir.</p>}
      <button className="account-primary" disabled={!connected||(channel==='general'&&!adult)}>Gönder</button>
    </form>
    {adult?<form className="company-form" onSubmit={event=>{
      event.preventDefault();
      const line=tidyChat(draft),problem=chatProblem(line);
      // Refused here with the same rule the server applies, so the text stays in the box for a correction.
      setRefused(problem??'');
      if(!problem) {send(channel,line);setDraft('');}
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
    {error&&<p role="alert">{error}</p>}
  </div>;
}
