import {useEffect,useState} from 'react';
import {partyPolicies} from '@life/game-config';
import type {ElectionSchedule,MunicipalCampaign,NationalElectionKind,ParliamentElectionState,MunicipalCouncilElectionState,MunicipalElectionState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

const date=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'});
const phaseLabels={
  scheduled:'Takvim yayımlandı',
  announced:'Seçim ilan edildi',
  campaign:'Kampanya dönemi',
  voting_window:'Oy verme açık',
};

const applicationErrors:Record<string,string>={
  CANDIDACY_CLOSED:'Bu seçim için aday başvurusu kapalı.',
  CANDIDACY_INELIGIBLE:'Adaylık için 18 yaşını doldurmalısın.',
  CANDIDACY_NOT_NOMINATED:'Bu belediye için geçerli bir parti adaylığın bulunmuyor.',
  COUNCIL_WRONG_DISTRICT:'Yalnızca kayıtlı mahallenin belediye meclisine aday olabilirsin.',
  CANDIDACY_EXISTS:'Bu dönem için adaylık kaydı zaten var.',
  CAMPAIGN_CLOSED:'Bu seçimin kampanya dönemi kapalı.',
  CAMPAIGN_NOT_CANDIDATE:'Etkinlik yayımlamak için partinin onaylı adayı olmalısın.',
  CAMPAIGN_UNKNOWN_TOPIC:'Bu konu parti programında yer almıyor.',
  ELECTION_RATE_LIMIT:'Çok fazla oy isteği gönderildi. Bir dakika sonra tekrar dene.',
  MUNICIPAL_VOTE_CLOSED:'Bu seçimde oy verme kapalı.',
  MUNICIPAL_VOTE_INELIGIBLE:'Oy vermek için karakterin 18 yaşında veya daha büyük, hesabın da seçim ilanından önce açılmış olmalı.',
  MUNICIPAL_VOTE_UNKNOWN_CANDIDATE:'Yalnızca kayıtlı mahallenin belediyesindeki adaylara oy verebilirsin.',
  MUNICIPAL_VOTE_DUPLICATE:'Bu seçimde oyun zaten kaydedilmiş.',
  CAMPAIGN_ALREADY_PUBLISHED:'Bu konuda etkinlik duyurusu zaten yayımlandı.',
};

const resultLabels={elected:'Başkan seçildi',tie:'Oylar eşit · NPC vekil',no_votes:'Geçerli oy yok · NPC vekil'};
const policy=(topic:string)=>partyPolicies[topic as keyof typeof partyPolicies]??topic;

function CampaignDetails({campaign}:{campaign:MunicipalCampaign}) {
  return <dl className="candidate-campaign">
    <dt>Parti programı</dt>
    <dd>{campaign.topics.map(policy).join(' · ')||'Henüz yayımlanmadı.'}</dd>
    <dt>Seçim vaatleri</dt>
    <dd>{campaign.promises.map(policy).join(' · ')||'Henüz yayımlanmadı.'}</dd>
    <dt>Kampanya etkinlikleri</dt>
    <dd>{campaign.events.length?<ul>{campaign.events.map(event=>
      <li key={event.topic}>{policy(event.topic)} · <time dateTime={event.publishedAt}>{date.format(new Date(event.publishedAt))}</time></li>
    )}</ul>:'Henüz etkinlik duyurusu yok.'}</dd>
  </dl>;
}

function CampaignPublication({topics,pending,onPublish}:{topics:string[];pending:boolean;onPublish:(topic:string)=>void}) {
  const [topic,setTopic]=useState('');
  const selected=topics.includes(topic)?topic:topics[0];
  if(!selected) return null;
  return <div className="company-form">
    <label>Kampanya etkinliği konusu<select value={selected} onChange={event=>setTopic(event.target.value)}>
      {topics.map(key=><option key={key} value={key}>{policy(key)}</option>)}
    </select></label>
    <button className="account-secondary" disabled={pending} onClick={()=>onPublish(selected)}>Etkinliği duyur</button>
  </div>;
}

function ElectionDates({calendar,title,applicationsCloseAt,footer,preview=false}:{
  calendar:ElectionSchedule;title:string;applicationsCloseAt?:string;footer:string;preview?:boolean;
}) {
  const phase=preview&&calendar.phase==='voting_window'?'Takvim yayımlandı':phaseLabels[calendar.phase];
  return <section className="shift-task" aria-label={title+' seçim takvimi'}>
    <strong>{title} seçimi · {calendar.round}. dönem</strong>
    <small>{phase} · Her {calendar.cycleDays} gerçek günde bir</small>
    <dl>
      <dt>Seçim ilanı</dt><dd><time dateTime={calendar.announcementAt}>{date.format(new Date(calendar.announcementAt))}</time></dd>
      {applicationsCloseAt&&<>
        <dt>Başvuru kapanışı ve kampanya başlangıcı</dt><dd><time dateTime={applicationsCloseAt}>{date.format(new Date(applicationsCloseAt))}</time></dd>
      </>}
      <dt>{preview?'Planlanan oy verme başlangıcı':'Oy verme başlangıcı'}</dt>
      <dd><time dateTime={calendar.votingStartsAt}>{date.format(new Date(calendar.votingStartsAt))}</time></dd>
      <dt>{preview?'Planlanan oy verme bitişi':'Oy verme bitişi'}</dt>
      <dd><time dateTime={calendar.votingEndsAt}>{date.format(new Date(calendar.votingEndsAt))}</time></dd>
    </dl>
    <small>{footer}</small>
  </section>;
}

function SecretBallot({url,round,municipality,candidates,alreadyVoted}:{
  url:string;round:string;municipality?:string;alreadyVoted:boolean;
  candidates:{candidateId:string;name:string;partyName:string}[];
}) {
  const [choice,setChoice]=useState('');
  const [pending,setPending]=useState(false);
  const [voted,setVoted]=useState(alreadyVoted);
  const [error,setError]=useState('');
  const chosen=candidates.some(candidate=>candidate.candidateId===choice);

  const vote=async()=>{
    setPending(true);setError('');
    try {
      await submitAccount<{hasVoted:boolean}>(url,{candidateId:choice,votingStartsAt:round});
      setChoice('');setVoted(true);
    } catch(error) {
      if(error instanceof AccountError&&error.code==='MUNICIPAL_VOTE_DUPLICATE') {
        setChoice('');setVoted(true);
      } else setError(error instanceof AccountError?(applicationErrors[error.code]??error.message):'Oy gönderilemedi.');
    } finally {setPending(false);}
  };

  return <section className="shift-task" aria-label="Gizli oy pusulası">
    <strong>Gizli oy pusulası</strong>
    {municipality&&<small>{municipality}</small>}
    {voted?<p role="status">Oyun kaydedildi.</p>:!municipality?<small>Oy vermek için karakterin 18 yaşında veya daha büyük, hesabın da seçim ilanından önce açılmış olmalı.</small>
      :!candidates.length?<small>Bu seçimde oy pusulasında aday yok.</small>
      :<form className="company-form" onSubmit={event=>{event.preventDefault();if(chosen&&!pending) void vote();}}>
        <label>Aday<select value={choice} onChange={event=>setChoice(event.target.value)}>
          <option value="">Aday seç</option>
          {candidates.map(candidate=><option key={candidate.candidateId} value={candidate.candidateId}>{candidate.name} · {candidate.partyName}</option>)}
        </select></label>
        <small>Bir kez oy verebilirsin. Gönderdiğin oy değiştirilemez.</small>
        <button className="account-primary" disabled={pending||!chosen}>Oyumu gönder</button>
        {error&&<p role="alert">{error}</p>}
      </form>}
  </section>;
}

function CouncilElectionsPanel() {
  const [calendar,setCalendar]=useState<MunicipalCouncilElectionState>();
  const [failed,setFailed]=useState(false);
  const [note,setNote]=useState('');
  const [pending,setPending]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    void request<MunicipalCouncilElectionState>('elections/municipal/council',{signal:controller.signal})
      .then(setCalendar).catch(()=>{if(!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[]);

  if(!calendar) return <p className="account-description" role="status">
    {failed?'Meclis takvimi yüklenemedi.':'Meclis takvimi yükleniyor…'}
  </p>;

  const submit=async(action:'apply'|'campaign',data:{districtId:string}|{topic:string},success:string)=>{
    setPending(true);setNote('');
    try {
      setCalendar(await submitAccount<MunicipalCouncilElectionState>(`elections/municipal/council/${action}`,{...data,votingStartsAt:calendar.votingStartsAt}));
      setNote(success);
    } catch(error) {
      setNote(error instanceof AccountError?(applicationErrors[error.code]??error.message):'Başvuru tamamlanamadı.');
    } finally {setPending(false);}
  };

  return <div className="government elections">
    <ElectionDates calendar={calendar} title="Belediye meclisi" applicationsCloseAt={calendar.applicationsCloseAt}
      footer={`En çok oy alan ${calendar.seatsPerCouncil} adaya kadar meclise girer. Son sandalyeyi etkileyen eşitlikte ilgili sandalyeler boş kalır.`}/>
    {calendar.phase==='voting_window'&&<SecretBallot url="elections/municipal/council/vote" round={calendar.votingStartsAt}
      municipality={calendar.councils.find(council=>council.districtId===calendar.myVotingDistrict)?.municipality}
      candidates={calendar.candidates.filter(candidate=>candidate.districtId===calendar.myVotingDistrict)} alreadyVoted={calendar.hasVoted}/>}
    {calendar.latestResults&&<section className="shift-task" aria-label="Son belediye meclisi seçim sonuçları">
      <strong>Son belediye meclisi seçim sonuçları</strong>
      <small>Dönem sonu · {date.format(new Date(calendar.latestResults.termEndsAt))}</small>
      {calendar.latestResults.councils.map(result=><div className="election-contest" key={result.districtId}>
        <strong>{calendar.councils.find(council=>council.districtId===result.districtId)?.municipality} Meclisi</strong>
        <small>{result.candidates.filter(candidate=>candidate.winner).length} / {calendar.seatsPerCouncil} sandalye doldu</small>
        {result.candidates.length>0&&<ul className="company-payroll">{result.candidates.map(candidate=>
          <li key={candidate.candidateId}>{candidate.name} · {candidate.partyName} · {candidate.votes} oy{candidate.winner?' · Seçildi':candidate.cutoffTie?' · Eşit oy':''}</li>
        )}</ul>}
      </div>)}
    </section>}
    <section className="shift-task" aria-label="Seçime katılacak belediye meclisleri">
      <strong>Belediye meclisleri</strong>
      {note&&<p role="status">{note}</p>}
      <ul className="company-payroll">
        {calendar.councils.map(council=>{
          const candidates=calendar.candidates.filter(candidate=>candidate.districtId===council.districtId);
          return <li className="election-contest" key={council.districtId}>
            <strong>{council.municipality} Meclisi</strong>
            {candidates.length?<ul>{candidates.map(candidate=><li key={candidate.candidateId}>{candidate.name} · {candidate.partyName}
              {candidate.campaign&&<CampaignDetails campaign={candidate.campaign}/>}
            </li>)}</ul>
              :<small>Henüz onaylı aday yok.</small>}
            {calendar.myNomination===council.districtId&&calendar.phase==='announced'&&<button className="account-secondary"
              disabled={pending} onClick={()=>void submit('apply',{districtId:council.districtId},'Meclis adaylığın onaylandı.')}>Meclis adaylığını onayla</button>}
            {calendar.myCandidacy===council.districtId&&<small>Adaylığın onaylandı.</small>}
            {calendar.myCandidacy===council.districtId&&<CampaignPublication topics={calendar.myCampaignTopics} pending={pending}
              onPublish={topic=>void submit('campaign',{topic},'Kampanya etkinliği duyuruldu.')}/>}
          </li>;
        })}
      </ul>
    </section>
  </div>;
}

function NationalElectionsPanel({kind}:{kind:NationalElectionKind}) {
  const title=kind==='parliament'?'Milletvekilliği':'Devlet başkanlığı';
  const [calendar,setCalendar]=useState<ParliamentElectionState>();
  const [failed,setFailed]=useState(false);
  const [pending,setPending]=useState(false);
  const [note,setNote]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void request<ParliamentElectionState>(`elections/${kind}`,{signal:controller.signal})
      .then(setCalendar).catch(()=>{if(!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[kind]);

  if(!calendar) return <p className="account-description" role="status">
    {failed?title+' takvimi yüklenemedi.':title+' takvimi yükleniyor…'}
  </p>;

  const submit=async(action:'apply'|'campaign',data:{officeId:string}|{topic:string},success:string)=>{
    setPending(true);setNote('');
    try {
      setCalendar(await submitAccount<ParliamentElectionState>(`elections/${kind}/${action}`,{...data,votingStartsAt:calendar.votingStartsAt}));
      setNote(success);
    } catch(error) {
      setNote(error instanceof AccountError?(applicationErrors[error.code]??error.message):'İşlem tamamlanamadı.');
    } finally {setPending(false);}
  };

  return <div className="government elections">
    <ElectionDates calendar={calendar} title={title} applicationsCloseAt={calendar.applicationsCloseAt}
      footer={`Aday başvurusu ${calendar.applicationsOpen?'açık':'kapalı'}. Saatler Türkiye saatiyle gösterilir.`}/>
    {calendar.phase==='voting_window'&&<SecretBallot url={`elections/${kind}/vote`} round={calendar.votingStartsAt}
      municipality={calendar.canVote?calendar.province:undefined} candidates={calendar.candidates} alreadyVoted={calendar.hasVoted}/>}
    {calendar.latestResults&&<section className="shift-task" aria-label={title+' seçim sonuçları'}>
      <strong>{title} seçim sonuçları</strong>
      <small>Dönem sonu · {date.format(new Date(calendar.latestResults.termEndsAt))}</small>
      {calendar.latestResults.contests.map(result=><div className="election-contest" key={result.officeId}>
        <strong>{calendar.seats.find(seat=>seat.officeId===result.officeId)?.title}</strong>
        <small>{result.status==='elected'?'Seçildi':resultLabels[result.status]}</small>
        {result.candidates.length>0&&<ul className="company-payroll">{result.candidates.map(candidate=>
          <li key={candidate.partyName}>{candidate.name} · {candidate.partyName} · {candidate.votes} oy{candidate.winner?' · Kazanan':''}</li>
        )}</ul>}
      </div>)}
    </section>}
    <section className="shift-task" aria-label={title+" seçim çevresi"}>
      <strong>{calendar.province} · {calendar.seats.length} sandalye</strong>
      {note&&<p role="status">{note}</p>}
      <ul className="company-payroll">
        {calendar.seats.map(seat=>{
          const candidates=calendar.candidates.filter(candidate=>candidate.officeId===seat.officeId);
          return <li className="election-contest" key={seat.officeId}>
            <strong>{seat.title}</strong>
            {candidates.length?<ul>{candidates.map(candidate=><li key={candidate.candidateId}>
              {candidate.name} · {candidate.partyName}
              {candidate.campaign&&<CampaignDetails campaign={candidate.campaign}/>}
            </li>)}</ul>
              :<small>Henüz onaylı aday yok.</small>}
            {calendar.myNominations.includes(seat.officeId)&&calendar.applicationsOpen&&<button className="account-secondary"
              disabled={pending} onClick={()=>void submit('apply',{officeId:seat.officeId},title+' adaylığın onaylandı.')}>{title} adaylığını onayla</button>}
             {calendar.myCandidacy===seat.officeId&&<small>Adaylığın onaylandı.</small>}
            {calendar.myCandidacy===seat.officeId&&<CampaignPublication topics={calendar.myCampaignTopics} pending={pending}
              onPublish={topic=>void submit('campaign',{topic},'Kampanya etkinliği duyuruldu.')}/>}
          </li>;
        })}
      </ul>
    </section>
  </div>;
}

export function ElectionsPanel() {
  const [view,setView]=useState<'mayor'|'council'|NationalElectionKind>('mayor');
  return <>
    <nav className="bank-actions government-nav" aria-label="Seçim türü">
      <button className="account-secondary" aria-pressed={view==='mayor'} onClick={()=>setView('mayor')}>Belediye başkanlığı</button>
      <button className="account-secondary" aria-pressed={view==='council'} onClick={()=>setView('council')}>Belediye meclisi</button>
      <button className="account-secondary" aria-pressed={view==='parliament'} onClick={()=>setView('parliament')}>Milletvekilliği</button>
      <button className="account-secondary" aria-pressed={view==='presidency'} onClick={()=>setView('presidency')}>Devlet başkanlığı</button>
    </nav>
    {view==='mayor'?<MayorElectionsPanel/>:view==='council'?<CouncilElectionsPanel/>:<NationalElectionsPanel kind={view} key={view}/>}
  </>;
}

function MayorElectionsPanel() {
  const [calendar,setCalendar]=useState<MunicipalElectionState>();
  const [failed,setFailed]=useState(false);
  const [pending,setPending]=useState(false);
  const [note,setNote]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void request<MunicipalElectionState>('elections/municipal',{signal:controller.signal})
      .then(setCalendar).catch(()=>{if(!controller.signal.aborted) setFailed(true);});
    return ()=>controller.abort();
  },[]);

  if(!calendar) return <p className="account-description" role="status">
    {failed?'Seçim takvimi yüklenemedi.':'Seçim takvimi yükleniyor…'}
  </p>;

  const submit=async(action:'apply'|'campaign',data:{officeId:string}|{topic:string},success:string)=>{
    setPending(true);setNote('');
    try {
      setCalendar(await submitAccount<MunicipalElectionState>(`elections/municipal/${action}`,{...data,votingStartsAt:calendar.votingStartsAt}));
      setNote(success);
    } catch(error) {
      setNote(error instanceof AccountError?(applicationErrors[error.code]??error.message):'İşlem tamamlanamadı.');
    } finally {setPending(false);}
  };

  const ballotOffice=calendar.contests.find(contest=>contest.officeId===calendar.myVotingOffice);
  const ballot=calendar.candidacies.filter(candidate=>candidate.officeId===ballotOffice?.officeId);

  return <div className="government elections">
    <ElectionDates calendar={calendar} title="Belediye başkanlığı" applicationsCloseAt={calendar.applicationsCloseAt}
      footer={`Saatler Türkiye saatiyle gösterilir. Aday başvurusu ${calendar.applicationsOpen?'açık':'kapalı'}.`}/>
    {calendar.latestResults&&<section className="shift-task" aria-label="Son belediye seçim sonuçları">
      <strong>Son belediye seçim sonuçları</strong>
      <small>İlan · {date.format(new Date(calendar.latestResults.publishedAt))}</small>
      <small>Dönem sonu · {date.format(new Date(calendar.latestResults.termEndsAt))}</small>
      {calendar.latestResults.contests.map(result=><div className="election-contest" key={result.officeId}>
        <strong>{calendar.contests.find(contest=>contest.officeId===result.officeId)?.municipality}</strong>
        <small>{resultLabels[result.status]}</small>
        {result.candidates.length>0&&<ul className="company-payroll">
          {result.candidates.map(candidate=><li key={candidate.partyName}>
            {candidate.name} · {candidate.partyName} · {candidate.votes} oy{candidate.winner?' · Kazanan':''}
          </li>)}
        </ul>}
      </div>)}
    </section>}
    {calendar.phase==='voting_window'&&<SecretBallot url="elections/municipal/vote" round={calendar.votingStartsAt}
      municipality={ballotOffice?.municipality} candidates={ballot} alreadyVoted={calendar.hasVoted}/>}
    <section className="shift-task" aria-label="Seçime katılacak belediyeler">
      <strong>Belediyeler</strong>
      {note&&<p role="status">{note}</p>}
      {calendar.contests.map(item=>{
        const candidates=calendar.candidacies.filter(candidate=>candidate.officeId===item.officeId);
        return <div className="election-contest" key={item.officeId}>
          <strong>{item.municipality}</strong>
          {candidates.length?<ul className="company-payroll">{candidates.map(candidate=>
            <li key={candidate.partyName}>
              <strong>{candidate.name} · {candidate.partyName}</strong>
              {candidate.campaign&&<CampaignDetails campaign={candidate.campaign}/>}
            </li>
          )}</ul>:<small>Henüz onaylı aday yok.</small>}
          {calendar.myCandidacy===item.officeId&&<small>Aday başvurun onaylandı.</small>}
          {calendar.myCandidacy===item.officeId&&<CampaignPublication topics={calendar.myCampaignTopics} pending={pending}
            onPublish={topic=>void submit('campaign',{topic},'Kampanya etkinliği duyuruldu.')}/>}
          {calendar.myNominations.includes(item.officeId)&&<button className="account-secondary"
            disabled={!calendar.applicationsOpen||pending} onClick={()=>void submit('apply',{officeId:item.officeId},'Aday başvurun onaylandı.')}>Adaylığı onayla ve başvur</button>}
        </div>;
      })}
    </section>
  </div>;
}
