import {useEffect,useState} from 'react';
import {partyPolicies} from '@life/game-config';
import type {MunicipalElectionState} from '@life/shared';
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
  CANDIDACY_EXISTS:'Bu dönem için adaylık kaydı zaten var.',
  CAMPAIGN_CLOSED:'Bu seçimin kampanya dönemi kapalı.',
  CAMPAIGN_NOT_CANDIDATE:'Etkinlik yayımlamak için partinin onaylı adayı olmalısın.',
  CAMPAIGN_UNKNOWN_TOPIC:'Bu konu parti programında yer almıyor.',
  MUNICIPAL_VOTE_CLOSED:'Bu seçimde oy verme kapalı.',
  MUNICIPAL_VOTE_INELIGIBLE:'Oy vermek için 18 yaşını doldurmuş bir karakterin olmalı.',
  MUNICIPAL_VOTE_UNKNOWN_CANDIDATE:'Yalnızca kayıtlı mahallenin belediyesindeki adaylara oy verebilirsin.',
  MUNICIPAL_VOTE_DUPLICATE:'Bu seçimde oyun zaten kaydedilmiş.',
  CAMPAIGN_ALREADY_PUBLISHED:'Bu konuda etkinlik duyurusu zaten yayımlandı.',
};

const resultLabels={elected:'Başkan seçildi',tie:'Oylar eşit · NPC vekil',no_votes:'Geçerli oy yok · NPC vekil'};
const policy=(topic:string)=>partyPolicies[topic as keyof typeof partyPolicies]??topic;

export function ElectionsPanel() {
  const [calendar,setCalendar]=useState<MunicipalElectionState>();
  const [failed,setFailed]=useState(false);
  const [pending,setPending]=useState(false);
  const [topic,setTopic]=useState('');
  const [choice,setChoice]=useState('');
  const [ballotError,setBallotError]=useState('');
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

  const selectedTopic=calendar.myCampaignTopics.includes(topic)?topic:calendar.myCampaignTopics[0];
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
  const choiceOnBallot=ballot.some(candidate=>candidate.candidateId===choice);
  const vote=async()=>{
    setPending(true);setBallotError('');
    try {
      await submitAccount<{hasVoted:boolean}>('elections/municipal/vote',{candidateId:choice,votingStartsAt:calendar.votingStartsAt});
      setChoice('');
      setCalendar({...calendar,hasVoted:true});
    } catch(error) {
      if(error instanceof AccountError&&error.code==='MUNICIPAL_VOTE_DUPLICATE') {
        setChoice('');
        setCalendar({...calendar,hasVoted:true});
      } else {
        setBallotError(error instanceof AccountError?(applicationErrors[error.code]??error.message):'Oy gönderilemedi.');
      }
    } finally {setPending(false);}
  };

  return <div className="government elections">
    <section className="shift-task" aria-label="Belediye başkanlığı seçim takvimi">
      <strong>Belediye başkanlığı seçimi · {calendar.round}. dönem</strong>
      <small>{phaseLabels[calendar.phase]} · Her {calendar.cycleDays} gerçek günde bir</small>
      <dl>
        <dt>Seçim ilanı</dt><dd><time dateTime={calendar.announcementAt}>{date.format(new Date(calendar.announcementAt))}</time></dd>
        <dt>Başvuru kapanışı ve kampanya başlangıcı</dt><dd><time dateTime={calendar.applicationsCloseAt}>{date.format(new Date(calendar.applicationsCloseAt))}</time></dd>
        <dt>Oy verme başlangıcı</dt><dd><time dateTime={calendar.votingStartsAt}>{date.format(new Date(calendar.votingStartsAt))}</time></dd>
        <dt>Oy verme bitişi</dt><dd><time dateTime={calendar.votingEndsAt}>{date.format(new Date(calendar.votingEndsAt))}</time></dd>
      </dl>
      <small>Saatler Türkiye saatiyle gösterilir. Aday başvurusu {calendar.applicationsOpen?'açık':'kapalı'}.</small>
    </section>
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
    {calendar.phase==='voting_window'&&<section className="shift-task" aria-label="Gizli oy pusulası">
      <strong>Gizli oy pusulası</strong>
      {ballotOffice&&<small>{ballotOffice.municipality} · Kayıtlı mahallene göre</small>}
      {calendar.hasVoted?<p role="status">Oyun kaydedildi.</p>:!ballotOffice?<small>Oy vermek için 18 yaşını doldurmuş bir karakterin olmalı.</small>
        :!ballot.length?<small>Bu belediye için oy pusulasında aday yok.</small>
        :<form className="company-form" onSubmit={event=>{event.preventDefault();if(choiceOnBallot&&!pending) void vote();}}>
          <label>Aday<select value={choice} onChange={event=>setChoice(event.target.value)}>
            <option value="">Aday seç</option>
            {ballot.map(candidate=><option key={candidate.candidateId} value={candidate.candidateId}>{candidate.name} · {candidate.partyName}</option>)}
          </select></label>
          <small>Bir kez oy verebilirsin. Gönderdiğin oy değiştirilemez.</small>
          <button className="account-primary" disabled={pending||!choiceOnBallot}>Oyumu gönder</button>
          {ballotError&&<p role="alert">{ballotError}</p>}
        </form>}
    </section>}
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
              {candidate.campaign&&<dl className="candidate-campaign">
                <dt>Parti programı</dt>
                <dd>{candidate.campaign.topics.map(policy).join(' · ')||'Henüz yayımlanmadı.'}</dd>
                <dt>Seçim vaatleri</dt>
                <dd>{candidate.campaign.promises.map(policy).join(' · ')||'Henüz yayımlanmadı.'}</dd>
                <dt>Kampanya etkinlikleri</dt>
                <dd>{candidate.campaign.events.length?<ul>{candidate.campaign.events.map(event=>
                  <li key={event.topic}>{policy(event.topic)} · <time dateTime={event.publishedAt}>{date.format(new Date(event.publishedAt))}</time></li>
                )}</ul>:'Henüz etkinlik duyurusu yok.'}</dd>
              </dl>}
            </li>
          )}</ul>:<small>Henüz onaylı aday yok.</small>}
          {calendar.myCandidacy===item.officeId&&<small>Aday başvurun onaylandı.</small>}
          {calendar.myCandidacy===item.officeId&&selectedTopic&&<div className="company-form">
            <label>Kampanya etkinliği konusu<select value={selectedTopic} onChange={event=>setTopic(event.target.value)}>
              {calendar.myCampaignTopics.map(key=><option key={key} value={key}>{policy(key)}</option>)}
            </select></label>
            <button className="account-secondary" disabled={pending}
              onClick={()=>void submit('campaign',{topic:selectedTopic},'Kampanya etkinliği duyuruldu.')}>Etkinliği duyur</button>
          </div>}
          {calendar.myNominations.includes(item.officeId)&&<button className="account-secondary"
            disabled={!calendar.applicationsOpen||pending} onClick={()=>void submit('apply',{officeId:item.officeId},'Aday başvurun onaylandı.')}>Adaylığı onayla ve başvur</button>}
        </div>;
      })}
    </section>
  </div>;
}
