import {useCallback,useEffect,useState} from 'react';
import {districts,offices,partyColors,partyEvents,partyLogos,partyNames,partyPolicies,partyRules} from '@life/game-config';
import type {PartyCommand,PartyEvent,PartyState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

const title=(id:string)=>offices.find(office=>office.id===id)?.title??id;
const policies=Object.entries(partyPolicies);
const policy=(id:string)=>partyPolicies[id as keyof typeof partyPolicies]??id;
const money=(amount:number)=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(amount/100);
const roleText={chair:'Başkan',board:'Yönetim kurulu',member:'Üye'};
const errors:Record<string,string>={
  TOO_YOUNG:'Siyasi katılım için 18 yaşını doldurmalısın.',
  PARTY_INELIGIBLE:'Üyelik veya kurucu koşulları karşılanmıyor.',
  PARTY_NAME_TAKEN:'Bu ad başka bir oluşum tarafından kullanılıyor.',
  PARTY_FOUNDING_WAIT:'Kurucuların bekleme süresini ve onaylarını kontrol et.',
  PARTY_FUNDS_LOW:'Kampanya için parti kasasında yeterli para yok.',
  PARTY_FUNDS_LIMIT:'Parti kasası üst sınırına ulaşıldı.',
  PARTY_EVENT_LIMIT:'Bugün aynı türde bir toplantı zaten düzenlendi.',
  PARTY_BALLOT_OPEN:'Parti içi oylama sürüyor.',
  PARTY_VOTE_CLOSED:'Oy kullanma hakkın yok, oyun kayıtlı veya süre doldu.',
  PARTY_PROMISE_TOPIC:'Vaat ve etkinlik konuları parti programında yer almalı.',
  PARTY_CHAIR_LEAVE:'Ayrılmadan önce başkanlığı parti içi seçimle devret.',
  PARTY_PERMISSION:'Bu işlem için parti yetkin yetersiz.',
  INSUFFICIENT_FUNDS:'Cüzdanında yeterli bakiye yok.',
};

function EventList({items,day}:{items:PartyEvent[];day:number}) {
  return items.length?<ul className="company-payroll">{items.map(item=><li key={item.id}>
    <span>{partyEvents[item.event as keyof typeof partyEvents]} · {policy(item.topic)}</span>
    <small>{item.organizer} · {Math.floor(item.day)===Math.floor(day)?'Bugün':(Math.floor(day)-Math.floor(item.day))+' oyun günü önce'}</small>
  </li>)}</ul>:<small>Henüz etkinlik kaydı yok.</small>;
}

export function PartiesPanel({character,onBalanceChange}:{character:string;onBalanceChange:()=>void}) {
  const [councilDistrict,setCouncilDistrict]=useState<string>(districts[0].id);
  const [state,setState]=useState<PartyState>();
  const [busy,setBusy]=useState(false), [note,setNote]=useState('');
  const [name,setName]=useState<string>(partyNames[0]), [color,setColor]=useState<string>(partyColors[0]), [logo,setLogo]=useState<string>(partyLogos[0]);
  const [topics,setTopics]=useState<string[]>([]), [promises,setPromises]=useState<string[]>([]);
  const [nominee,setNominee]=useState(''), [office,setOffice]=useState('president');
  const [topic,setTopic]=useState(''), [event,setEvent]=useState('meeting'), [donation,setDonation]=useState('');
  const load=useCallback(async()=>{
    try {
      const next=await request<PartyState>('parties');
      setState(next);
      const party=next.parties.find(item=>item.id===next.own?.id);
      setTopics(party?.topics??[]);setPromises(party?.promises??[]);
    } catch {setNote('Parti kayıtları yüklenemedi.');}
  },[]);
  useEffect(()=>{void load();},[load]);

  const send=async(command:PartyCommand,done:string)=>{
    setBusy(true);setNote('');
    try {
      setState(await submitAccount<PartyState>('parties/action',command));setNote(done);
      if(command.kind==='found'||command.kind==='donate') onBalanceChange();
    } catch(error) {
      setNote(error instanceof AccountError?(errors[error.code]??error.message):'İşlem yapılamadı.');
    } finally {setBusy(false);}
  };

  if(!state) return <section className="shift-task"><p role="status">{note||'Parti kayıtları yükleniyor…'}</p>
    {note&&<button className="account-secondary" onClick={()=>void load()}>Tekrar dene</button>}</section>;

  const own=state.own, current=state.parties.find(party=>party.id===own?.id);
  const chair=own?.role==='chair';
  const member=own?.members.find(item=>item.id===character);
  const amount=Math.round(Number(donation)*100);
  const chosenTopic=current?.topics.includes(topic)?topic:current?.topics[0]??'';
  const chosenNominee=own?.members.some(item=>item.id===nominee)?nominee:own?.members[0]?.id??'';
  const button=(label:string,command:PartyCommand,done:string,disabled=false)=>(
    <button className="account-secondary" disabled={busy||disabled} onClick={()=>void send(command,done)}>{label}</button>
  );

  return <div className="government parties" aria-label="Siyasi partiler">
    <section className="shift-task">
      <strong>Siyasi partiler</strong>
      <small>Kurgusal Ardıçova partileri ve kuruluş girişimleri.</small>
      <button className="account-secondary" disabled={busy} onClick={()=>void load()}>Kayıtları yenile</button>
      <p role="status">{note}</p>
      {!state.adult&&<small>Siyasi katılım 18 yaşında açılır.</small>}
    </section>

    {!own&&<section className="shift-task">
      <strong>Kuruluş girişimi başlat</strong>
      <small>En az {partyRules.founders} kurucu, kurucu başına {partyRules.foundingDays} oyun günü, Siyasi Bilgi {partyRules.politicsLevel}. seviye ve kurucu onayı gerekir. Kuruluş harcı {money(partyRules.feeMinor)}.</small>
      {state.eligible&&<div className="company-form">
        <label>Kurgusal parti adı<select value={name} onChange={e=>setName(e.target.value)}>{partyNames.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Logo<select value={logo} onChange={e=>setLogo(e.target.value)}>{partyLogos.map(item=><option key={item}>{item}</option>)}</select></label>
        <label>Renk
          <select value={color} onChange={e=>setColor(e.target.value)}>{partyColors.map((item,i)=><option key={item} value={item}>{['Petrol mavisi','Kiremit','Zeytin','Mor','Bakır','Lacivert'][i]}</option>)}</select>
        </label>
        {button('Girişimi başlat',{kind:'create',name,color,logo},'Kuruluş girişimi açıldı.')}
      </div>}
    </section>}

    {own&&current&&<section className="shift-task">
      <strong>{current.logo} {current.name} · {roleText[own.role]}</strong>
      <ul className="company-payroll party-roster">{own.members.map(item=><li key={item.id}>
        <span>{item.name} · {roleText[item.role]}</span>
        {current.status==='draft'&&<small>{item.confirmed?'Onayladı':item.ready?'Onayı bekleniyor':'Kuruluş koşullarını tamamlıyor'}</small>}
        {chair&&current.status==='active'&&item.role!=='chair'&&button(item.role==='board'?'Kuruldan çıkar':'Kurula ata',
          {kind:'board',characterId:item.id,appoint:item.role!=='board'},'Yönetim kurulu güncellendi.')}
      </li>)}</ul>
      {current.status==='draft'&&<div className="bank-actions">
        {button('Kurucu olarak onayla',{kind:'confirm'},'Kurucu onayın kaydedildi.',!member?.ready||member.confirmed)}
        {chair&&button('Partiyi kur',{kind:'found'},'Parti kuruldu.',own.members.length<partyRules.founders||own.members.some(item=>!item.ready||!item.confirmed))}
      </div>}
      {(!chair||current.status==='draft')&&button(chair?'Girişimi kapat':'Üyelikten ayrıl',{kind:'leave'},'Üyelik işlemi tamamlandı.',Boolean(own.ballot))}
      {own.role!=='member'&&<>
        <strong>Üyelik başvuruları</strong>
        {own.requests.length?own.requests.map(item=><div key={item.id} className="company-form"><span>{item.name}</span><div className="bank-actions">
          {button('Kabul et',{kind:'decide',characterId:item.id,accept:true},'Başvuru kabul edildi.')}
          {button('Reddet',{kind:'decide',characterId:item.id,accept:false},'Başvuru reddedildi.')}
        </div></div>):<small>Bekleyen başvuru yok.</small>}
      </>}
    </section>}

    {own&&current?.status==='active'&&<>
      <section className="shift-task">
        <strong>Parti kasası · {money(own.budget)}</strong>
        <div className="company-form"><label>Bağış tutarı (₺)<input type="number" min="0.01" step="0.01" value={donation} onChange={e=>setDonation(e.target.value)}/></label></div>
        {button('Bağış yap',{kind:'donate',amountMinor:amount},'Bağış parti kasasına aktarıldı.',!Number.isSafeInteger(amount)||amount<1||amount>partyRules.maxBudgetMinor)}
        {own.ledger.length>0&&<ul className="company-payroll">{own.ledger.map((entry,i)=><li key={i}>
          {entry.reason==='party_donation'?'Bağış':'Kampanya gideri'} · {money(entry.amount)} · {new Date(entry.date).toLocaleString('tr-TR')}
        </li>)}</ul>}
      </section>

      <section className="shift-task">
        <strong>Parti içi başkanlık seçimi</strong>
        {!own.ballot&&own.nextBallotDay!==null&&<small>Sonraki düzenli seçime {Math.max(0,Math.ceil(own.nextBallotDay-state.day))} oyun günü kaldı.</small>}
        {own.latestBallot&&<>
          <small>{own.latestBallot.winner?'Son seçim · '+own.latestBallot.winner:'Son seçimde başkan değişmedi.'}</small>
          <ul className="company-payroll">{own.latestBallot.totals.map(item=><li key={item.name}>{item.name} · {item.votes} oy</li>)}</ul>
        </>}
        {own.ballot?<><small>Kalan süre · {Math.max(1,Math.ceil((own.ballot.end-state.day)*24))} oyun saati</small>
          {own.ballot.candidates.map(item=><div className="bank-actions" key={item.id}><span>{item.name}</span>
            {button('Oy ver',{kind:'vote',characterId:item.id},'Oyun kaydedildi.',!own.ballot?.eligible||Boolean(own.ballot?.voted))}
          </div>)}
          {own.ballot.voted&&<small>Oyun kaydedildi.</small>}
        </>:chair?button('Başkanlık oylaması aç',{kind:'open_ballot'},'Parti içi oylama başladı.'):<small>Açık oylama yok.</small>}
      </section>

      <section className="shift-task">
        <strong>Parti programı ve vaatleri</strong>
        {chair&&<><div className="company-form">{policies.map(([id,label])=><div className="bank-actions" key={id}>
          <label><input type="checkbox" checked={topics.includes(id)} onChange={e=>{
            if(e.target.checked) setTopics([...topics,id]);
            else {setTopics(topics.filter(item=>item!==id));setPromises(promises.filter(item=>item!==id));}
          }}/>{label}</label>
          <label><input aria-label={label+' vaadi'} type="checkbox" disabled={!topics.includes(id)} checked={promises.includes(id)}
            onChange={e=>setPromises(e.target.checked?[...promises,id]:promises.filter(item=>item!==id))}/>Vaat et</label>
        </div>)}</div>
        {button('Programı kaydet',{kind:'program',topics,promises},'Program ve vaatler kaydedildi.')}</>}
        {!chair&&<small>{current.topics.map(policy).join(' · ')||'Henüz program yayımlanmadı.'}</small>}
      </section>

      <section className="shift-task">
        <strong>Toplantılar ve kampanya</strong>
        {chair&&<div className="company-form">
          <label>Etkinlik türü<select value={event} onChange={e=>setEvent(e.target.value)}>
            {Object.entries(partyEvents).map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Etkinlik konusu<select value={chosenTopic} onChange={e=>setTopic(e.target.value)}>
            {!current.topics.length&&<option value="">Önce bir program yayımla</option>}
            {current.topics.map(id=><option key={id} value={id}>{policy(id)}</option>)}
          </select></label>
          {event==='campaign'&&<small>Kampanya gideri {money(partyRules.campaignFeeMinor)}.</small>}
          {button('Etkinliği düzenle',{kind:'event',event,topic:chosenTopic},'Etkinlik parti kayıtlarına eklendi.',!chosenTopic)}
        </div>}
        <EventList items={own.events} day={state.day}/>
      </section>

      <section className="shift-task">
        <strong>Parti adayları</strong>
        {own.nominees.map(item=><small key={item.officeId}>{title(item.officeId)} · {item.name}</small>)}
        {!own.nominees.length&&<small>Henüz aday belirlenmedi.</small>}
        {chair&&<div className="company-form">
          <label>Makam<select value={office} onChange={e=>setOffice(e.target.value)}>
            {offices.filter(item=>item.id==='president'||item.id.startsWith('mayor_')||item.id.startsWith('deputy_')).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
          </select></label>
          <label>Aday<select value={chosenNominee} onChange={e=>setNominee(e.target.value)}>
            {own.members.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {button('Aday belirle',{kind:'nominate',officeId:office,characterId:chosenNominee},'Parti adayı kaydedildi.',!chosenNominee)}
        </div>}
        <strong>Belediye meclisi adayları</strong>
        {own.councilNominees.map(item=><small key={item.characterId}>{districts.find(district=>district.id===item.districtId)?.municipality} Meclisi · {item.name}</small>)}
        {chair&&<div className="company-form">
          <label>Meclis<select value={councilDistrict} onChange={e=>setCouncilDistrict(e.target.value)}>
            {districts.map(district=><option key={district.id} value={district.id}>{district.municipality} Meclisi</option>)}
          </select></label>
          <label>Meclis adayı<select value={chosenNominee} onChange={e=>setNominee(e.target.value)}>
            {own.members.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {button('Meclis adayı belirle',{kind:'nominate_council',districtId:councilDistrict,characterId:chosenNominee},'Meclis adayı kaydedildi.',!chosenNominee)}
        </div>}
      </section>
    </>}

    <section className="shift-task">
      <strong>Parti ve girişim rehberi</strong>
      {!state.parties.length&&<small>Henüz parti veya girişim yok.</small>}
      {state.parties.map(party=><details key={party.id}>
        <summary><span style={{color:party.color}} aria-hidden="true">{party.logo}</span> {party.name} · {party.status==='draft'?'Kuruluş girişimi':'Parti'}</summary>
        <p>{party.chair} · {party.members} {party.status==='draft'?'kurucu':'üye'}</p>
        {party.status==='active'&&<>
          <p>Program · {party.topics.map(policy).join(', ')||'Henüz yayımlanmadı'}</p>
          <p>Vaatler · {party.promises.map(policy).join(', ')||'Henüz yayımlanmadı'}</p>
          <p>Parlamento · {party.representation.map(seat=>title(seat.office)+' '+seat.name).join(', ')||'Temsilci yok'}</p>
          <EventList items={party.campaigns} day={state.day}/>
        </>}
        {!own&&state.adult&&(party.status==='active'||state.eligible)&&button(party.hasApplied?'Başvuru bekliyor':party.status==='draft'?'Kurucu olarak başvur':'Üyelik başvurusu yap',
          {kind:'apply',partyId:party.id},'Başvurun iletildi.',party.hasApplied)}
      </details>)}
    </section>
  </div>;
}
