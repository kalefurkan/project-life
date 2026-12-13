/** §33: a player's card, the friend list and private conversations; all shown inside the chat panel. */
import {useEffect,useState} from 'react';
import {chatProblem,cityChatRules,eventRules,moderationRules,groupRules,tidyChat,type ReportReason} from '@life/game-config';
import type {ChatGroupView,EventCommand,GroupCommand,SocialEventView,Zone,PlayerProfile,PrivateMessage,SocialCommand,SocialState} from '@life/shared';
import {eventPlace,specOf,type EventVenue} from '@life/world-system';
import {request} from './account';

export type Act=(command:SocialCommand,done:string)=>Promise<boolean>;
export type GroupAct=(command:GroupCommand,done:string)=>Promise<boolean>;
export type EventAct=(command:EventCommand,done:string)=>Promise<boolean>;
export type Chosen={id:string;name:string};

export function PlayerCard({player,social,act,onWrite,onClose}:{player:Chosen;social?:SocialState;act:Act;onWrite:()=>void;onClose:()=>void}) {
  const [profile,setProfile]=useState<PlayerProfile>();
  const [reason,setReason]=useState<ReportReason>('harassment');
  const blocked=social?.blocked.some(item=>item.id===player.id);
  // The card reloads whenever an action changed the social state.
  useEffect(()=>{
    setProfile(undefined);
    if(blocked) return;
    const abort=new AbortController();
    request<PlayerProfile>(`social/profile/${player.id}`,{signal:abort.signal}).then(next=>{if(!abort.signal.aborted) setProfile(next);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[player.id,blocked,social]);
  const button=(label:string,command:SocialCommand,done:string)=><button type="button" className="account-secondary" onClick={()=>void act(command,done)}>{label}</button>;
  const target=player.id;
  return <section className="shift-task" aria-label="Oyuncu seçenekleri">
    <strong>{player.name}</strong>
    {blocked?<small>Engellendi. Mesajları birbirinize ulaşmaz.</small>:profile&&<>
      <small>{specOf[profile.home as keyof typeof specOf]?.name??'Bilinmeyen'} mahallesinden · {profile.friends} arkadaş · {profile.followers} takipçi</small>
      {!profile.canFriend?<small>Arkadaşlık yalnızca aynı yaş grubunda kurulabilir.</small>
        :profile.status===null?button('Arkadaş ekle',{kind:'friend',target},'Arkadaşlık isteği gönderildi.')
        :profile.status==='incoming'?<>{button('İsteği kabul et',{kind:'friend',target},`${player.name} artık arkadaşın.`)}{button('Reddet',{kind:'unfriend',target},'İstek reddedildi.')}</>
        :profile.status==='outgoing'?button('İsteği geri çek',{kind:'unfriend',target},'İstek geri çekildi.')
        :<><button type="button" className="account-secondary" onClick={onWrite}>Mesaj yaz</button>{button('Arkadaşlıktan çıkar',{kind:'unfriend',target},'Arkadaşlıktan çıkarıldı.')}</>}
      {profile.followed?button('Takibi bırak',{kind:'unfollow',target},'Takip bırakıldı.'):button('Takip et',{kind:'follow',target},'Takip ediliyor. Etkinlikleri sana duyurulacak.')}
    </>}
    {!blocked&&button('Engelle',{kind:'block',target},`${player.name} engellendi.`)}
    <label>Şikâyet nedeni<select value={reason} onChange={event=>setReason(event.target.value as ReportReason)}>
      {Object.entries(moderationRules.reasons).map(([id,label])=><option value={id} key={id}>{label}</option>)}
    </select></label>
    {button('Şikâyet et',{kind:'report',target,reason},'Şikâyetin, sana ulaşan mesajlarla birlikte yöneticiye gönderildi.')}
    <button type="button" className="account-secondary" onClick={onClose}>Vazgeç</button>
  </section>;
}

export function Conversation({friend,adult,act,onClose}:{friend:Chosen;adult:boolean;act:Act;onClose:()=>void}) {
  const [messages,setMessages]=useState<PrivateMessage[]>([]);
  const [draft,setDraft]=useState('');
  const [phrase,setPhrase]=useState(0);
  const [refused,setRefused]=useState('');
  const [sent,setSent]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    const load=()=>request<{messages:PrivateMessage[]}>(`social/messages/${friend.id}`,{signal:abort.signal})
      .then(next=>{if(!abort.signal.aborted) setMessages(next.messages);}).catch(()=>undefined);
    void load();
    const timer=window.setInterval(()=>void load(),4000);
    return ()=>{abort.abort();window.clearInterval(timer);};
  },[friend.id,sent]);
  const send=async(line:{text:string}|{phrase:number})=>{
    if(!await act({kind:'message',target:friend.id,...line},'')) return;
    setSent(count=>count+1);
    if('text' in line) setDraft('');
  };
  return <section className="shift-task" aria-label={`${friend.name} ile özel mesajlar`}>
    <strong>{friend.name}</strong>
    <ul className="chat-history" role="log" aria-label="Özel mesajlar">
      {messages.map(message=><li key={message.id}><strong>{message.mine?'Sen':friend.name}</strong> {message.text}</li>)}
    </ul>
    {adult&&<form className="company-form" onSubmit={event=>{
      event.preventDefault();
      const line=tidyChat(draft),problem=chatProblem(line);
      setRefused(problem??'');
      if(!problem) void send({text:line});
    }}>
      <label>Özel mesajın<input value={draft} maxLength={cityChatRules.textMax} autoComplete="off" onChange={event=>{setDraft(event.target.value);setRefused('');}}/></label>
      {refused&&<p role="alert">{refused}</p>}
      <button className="account-primary" disabled={!draft.trim()}>Özel mesajı yolla</button>
    </form>}
    <label>Hazır özel mesaj<select value={phrase} onChange={event=>setPhrase(Number(event.target.value))}>
      {cityChatRules.phrases.map((text,index)=><option value={index} key={text}>{text}</option>)}
    </select></label>
    <button type="button" className="account-secondary" onClick={()=>void send({phrase})}>Hazır mesajı yolla</button>
    <button type="button" className="account-secondary" onClick={onClose}>Konuşmayı kapat</button>
  </section>;
}

export function FriendList({social,onCard,onWrite}:{social:SocialState;onCard:(player:Chosen)=>void;onWrite:(player:Chosen)=>void}) {
  const waiting=social.friends.filter(friend=>friend.status==='incoming'||friend.unread>0).length;
  return <details><summary>Arkadaşlar ({social.friends.filter(friend=>friend.status==='friend').length}){waiting>0&&` · ${waiting} yeni`}</summary>
    {social.friends.length===0&&<p>Sohbette bir oyuncunun adına dokunup arkadaş ekleyebilirsin.</p>}
    {social.friends.map(friend=><div className="product-row" key={friend.id}>
      <button type="button" className="chat-name" aria-label={`${friend.name} profilini aç`} onClick={()=>onCard(friend)}>{friend.name}</button>
      <small>{friend.status==='incoming'?'Seni arkadaş eklemek istiyor':friend.status==='outgoing'?'İstek bekliyor':friend.unread>0?`${friend.unread} okunmamış mesaj`:'Arkadaş'}</small>
      {friend.canWrite&&<button type="button" className="account-secondary" aria-label={`${friend.name} ile mesajlaş`} onClick={()=>onWrite(friend)}>Mesaj</button>}
    </div>)}
  </details>;
}

export function GroupList({social,adult,act}:{social:SocialState;adult:boolean;act:GroupAct}) {
  const [name,setName]=useState('');
  const invites=social.groups.filter(group=>group.invited).length;
  return <details><summary>Gruplarım ({social.groups.length-invites}){invites>0&&` · ${invites} davet`}</summary>
    {social.groups.map(group=><GroupCard key={group.id} group={group} friends={social.friends.filter(friend=>friend.status==='friend')} act={act}/>)}
    <form className="company-form" onSubmit={event=>{event.preventDefault();void act({kind:'create',name},'Grup kuruldu. Kanal listesine eklendi.').then(done=>{if(done) setName('');});}}>
      {adult&&<label>Yeni grup adı<input value={name} maxLength={groupRules.nameMax} autoComplete="off" onChange={event=>setName(event.target.value)}/></label>}
      <button className="account-secondary" disabled={adult&&name.trim().length<3}>Grup kur</button>
    </form>
  </details>;
}
function GroupCard({group,friends,act}:{group:ChatGroupView;friends:Chosen[];act:GroupAct}) {
  const [friend,setFriend]=useState('');
  const outside=friends.filter(item=>!group.members.some(member=>member.id===item.id));
  const chosen=outside.some(item=>item.id===friend)?friend:outside[0]?.id;
  return <section className="shift-task" aria-label={`${group.name} grubu`}>
    <strong>{group.name}</strong>
    {group.invited?<><small>Bu gruba davet edildin.</small>
      <button type="button" className="account-secondary" onClick={()=>void act({kind:'accept',group:group.id},'Gruba katıldın.')}>Daveti kabul et</button></>
    :group.members.map(member=><div className="product-row" key={member.id}><span>{member.name}</span>{member.invited&&<small>davetli</small>}
      {group.own&&!group.members.slice(0,1).some(first=>first.id===member.id)&&<button type="button" className="account-secondary" aria-label={`${member.name} adlı üyeyi çıkar`} onClick={()=>void act({kind:'remove',group:group.id,target:member.id},`${member.name} gruptan çıkarıldı.`)}>Çıkar</button>}</div>)}
    {group.own&&outside.length>0&&<><label>Davet edilecek arkadaş<select value={chosen} onChange={event=>setFriend(event.target.value)}>
      {outside.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <button type="button" className="account-secondary" onClick={()=>void act({kind:'invite',group:group.id,target:chosen!},'Davet gönderildi.')}>Davet et</button></>}
    <button type="button" className="account-secondary" onClick={()=>void act({kind:'leave',group:group.id},group.own?'Grup kapatıldı.':'Gruptan ayrıldın.')}>{group.own?'Grubu kapat':group.invited?'Daveti reddet':'Gruptan ayrıl'}</button>
  </section>;
}

const clock=(at:string)=>new Date(at).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
export function EventList({social,adult,area,act,onWalk}:{social:SocialState;adult:boolean;area:string;act:EventAct;onWalk:(zone:Zone,at?:{x:number;z:number})=>void}) {
  const [venue,setVenue]=useState<EventVenue>('park');
  const [minutes,setMinutes]=useState(5);
  const [title,setTitle]=useState('');
  const [preset,setPreset]=useState(0);
  const news=social.events.filter(item=>item.followed&&!item.going).length;
  return <details><summary>Etkinlikler ({social.events.length}){news>0&&` · ${news} yeni`}</summary>
    {social.events.map(item=><EventCard key={item.id} item={item} act={act} onWalk={onWalk}/>)}
    <form className="company-form" onSubmit={event=>{event.preventDefault();
      void act({kind:'create',venue,hood:area,minutes,...adult?{title}:{preset}},'Etkinlik duyuruldu.').then(done=>{if(done) setTitle('');});}}>
      <label>Etkinlik yeri<select value={venue} onChange={event=>setVenue(event.target.value as EventVenue)}>
        {(['park','cafe','restaurant'] as const).map(id=><option value={id} key={id}>{eventPlace(id,area)?.name}</option>)}
      </select></label>
      <label>Başlangıç<select value={minutes} onChange={event=>setMinutes(Number(event.target.value))}>
        {eventRules.delays.map(value=><option value={value} key={value}>{value===0?'Hemen':`${value} dakika sonra`}</option>)}
      </select></label>
      {adult?<label>Etkinlik başlığı<input value={title} maxLength={eventRules.titleMax} autoComplete="off" onChange={event=>setTitle(event.target.value)}/></label>
        :<label>Etkinlik başlığı<select value={preset} onChange={event=>setPreset(Number(event.target.value))}>{eventRules.titles.map((text,index)=><option value={index} key={text}>{text}</option>)}</select></label>}
      <button className="account-secondary" disabled={adult&&title.trim().length<3}>Etkinlik düzenle</button>
    </form>
  </details>;
}
function EventCard({item,act,onWalk}:{item:SocialEventView;act:EventAct;onWalk:(zone:Zone,at?:{x:number;z:number})=>void}) {
  const place=eventPlace(item.venue,item.hood);
  const running=Date.parse(item.startsAt)<=Date.now();
  return <section className="shift-task" aria-label={`${item.title} etkinliği`}>
    <strong>{item.title}</strong>
    <small>{place?.name} · {running?`sürüyor, ${clock(item.endsAt)} bitiş`:`${clock(item.startsAt)} başlıyor`} · {item.host} düzenliyor · {item.count} katılımcı{item.followed?' · takip ettiğin biri':''}</small>
    {!item.going&&<button type="button" className="account-secondary" onClick={()=>void act({kind:'join',event:item.id},'Katılacağını bildirdin.')}>Katıl</button>}
    {place&&<button type="button" className="account-secondary" onClick={()=>onWalk(place.zone,place.at)}>Oraya git</button>}
    {running&&!item.present&&<button type="button" className="account-secondary" onClick={()=>void act({kind:'arrive',event:item.id},'Etkinliktesin. Keyfin yerine geldi.')}>Buradayım</button>}
    {item.present&&<small>Katıldın.</small>}
    {item.mine?<button type="button" className="account-secondary" onClick={()=>void act({kind:'cancel',event:item.id},'Etkinlik iptal edildi.')}>Etkinliği iptal et</button>
      :item.going&&!item.present&&<button type="button" className="account-secondary" onClick={()=>void act({kind:'leave',event:item.id},'Katılımdan vazgeçtin.')}>Vazgeçtim</button>}
  </section>;
}

/** How many friend requests and unread conversations wait, for the mark on the chat button. */
export function useSocialWaiting(active:boolean,open:boolean) {
  const [waiting,setWaiting]=useState(0);
  useEffect(()=>{
    if(!active) {setWaiting(0);return;}
    const abort=new AbortController();
    const load=()=>request<SocialState>('social',{signal:abort.signal})
      .then(next=>{if(!abort.signal.aborted) setWaiting(next.friends.filter(friend=>friend.status==='incoming'||friend.unread>0).length+next.groups.filter(group=>group.invited).length+next.events.filter(item=>item.followed&&!item.going).length);}).catch(()=>undefined);
    void load();
    const timer=window.setInterval(()=>void load(),20_000);
    return ()=>{abort.abort();window.clearInterval(timer);};
  },[active,open]);
  return waiting;
}
