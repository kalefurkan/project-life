import {useState} from 'react';
import {cityChatRules} from '@life/game-config';
import type {CityChatChannel,CityChatMessage} from '@life/shared';

export function ChatPanel({adult,messages,connected,error,send}:{
  adult:boolean;
  messages:CityChatMessage[];connected:boolean;error:string;
  send:(channel:CityChatChannel,phrase:number)=>void;
}) {
  const [channel,setChannel]=useState<CityChatChannel>(adult?'general':'nearby');
  const [phrase,setPhrase]=useState(0);
  return <div className="company-form">
    <label>Kanal<select value={channel} onChange={event=>setChannel(event.target.value==='nearby'?'nearby':'general')}>
      <option value="general">Genel</option><option value="nearby">Yakınlık</option>
    </select></label>
    <ul className="chat-history" role="log" aria-label="Sohbet mesajları">
      {messages.filter(message=>message.channel===channel).map(message=>
        <li key={message.id}><strong>{message.name}</strong> {message.text}</li>)}
    </ul>
    <form className="company-form" onSubmit={event=>{event.preventDefault();send(channel,phrase);}}>
      <label>Hazır mesaj<select value={phrase} onChange={event=>setPhrase(Number(event.target.value))}>
        {cityChatRules.phrases.map((text,index)=><option value={index} key={text}>{text}</option>)}
      </select></label>
      {channel==='general'&&!adult&&<p>18 yaşından küçük karakterler yalnızca yakınlık kanalında yazabilir.</p>}
      <button className="account-primary" disabled={!connected||(channel==='general'&&!adult)}>Gönder</button>
    </form>
    {!connected&&<p role="status">Şehir odasına bağlanınca sohbet açılır.</p>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
