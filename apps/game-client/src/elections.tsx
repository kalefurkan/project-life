import {useEffect,useState} from 'react';
import {partyPolicies} from '@life/game-config';
import type {MunicipalElectionState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

const date=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'});
const phaseLabels={
  scheduled:'Takvim yayımlandı',
  announced:'Seçim ilan edildi',
  campaign:'Kampanya dönemi',
  voting_window:'Takvimdeki oy verme aralığı',
};

const applicationErrors:Record<string,string>={
  CANDIDACY_CLOSED:'Bu seçim için aday başvurusu kapalı.',
  CANDIDACY_INELIGIBLE:'Adaylık için 18 yaşını doldurmalısın.',
  CANDIDACY_NOT_NOMINATED:'Bu belediye için geçerli bir parti adaylığın bulunmuyor.',
  CANDIDACY_EXISTS:'Bu dönem için adaylık kaydı zaten var.',
  CAMPAIGN_CLOSED:'Bu seçimin kampanya dönemi kapalı.',
  CAMPAIGN_NOT_CANDIDATE:'Etkinlik yayımlamak için partinin onaylı adayı olmalısın.',
  CAMPAIGN_UNKNOWN_TOPIC:'Bu konu parti programında yer almıyor.',
  CAMPAIGN_ALREADY_PUBLISHED:'Bu konuda etkinlik duyurusu zaten yayımlandı.',
};

const policy=(topic:string)=>partyPolicies[topic as keyof typeof partyPolicies]??topic;

export function ElectionsPanel() {
  const [calendar,setCalendar]=useState<MunicipalElectionState>();
  const [failed,setFailed]=useState(false);
  const [pending,setPending]=useState(false);
  const [topic,setTopic]=useState('');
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

  return <div className="government elections">
    <section className="shift-task" aria-label="Belediye başkanlığı seçim takvimi">
      <strong>Belediye başkanlığı seçimi · {calendar.round}. dönem</strong>
      <small>{phaseLabels[calendar.phase]} · Her {calendar.cycleDays} gerçek günde bir</small>
      <dl>
        <dt>Seçim ilanı</dt><dd><time dateTime={calendar.announcementAt}>{date.format(new Date(calendar.announcementAt))}</time></dd>
        <dt>Başvuru kapanışı ve kampanya başlangıcı</dt><dd><time dateTime={calendar.applicationsCloseAt}>{date.format(new Date(calendar.applicationsCloseAt))}</time></dd>
        <dt>Planlanan oy verme başlangıcı</dt><dd><time dateTime={calendar.votingStartsAt}>{date.format(new Date(calendar.votingStartsAt))}</time></dd>
        <dt>Planlanan oy verme bitişi</dt><dd><time dateTime={calendar.votingEndsAt}>{date.format(new Date(calendar.votingEndsAt))}</time></dd>
      </dl>
      <small>Saatler Türkiye saatiyle gösterilir. Aday başvurusu {calendar.applicationsOpen?'açık':'kapalı'}.</small>
    </section>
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
