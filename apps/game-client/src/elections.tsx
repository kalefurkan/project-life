import {useEffect,useState} from 'react';
import type {MunicipalElectionState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';

const date=new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'});
const phaseLabels={
  scheduled:'Takvim yayımlandı',
  announced:'Seçim ilan edildi',
  voting_window:'Takvimdeki oy verme aralığı',
};

const applicationErrors:Record<string,string>={
  CANDIDACY_CLOSED:'Bu seçim için aday başvurusu kapalı.',
  CANDIDACY_INELIGIBLE:'Adaylık için 18 yaşını doldurmalısın.',
  CANDIDACY_NOT_NOMINATED:'Bu belediye için geçerli bir parti adaylığın bulunmuyor.',
  CANDIDACY_EXISTS:'Bu dönem için adaylık kaydı zaten var.',
};

export function ElectionsPanel() {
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

  const apply=async(officeId:string)=>{
    setPending(true);setNote('');
    try {
      setCalendar(await submitAccount<MunicipalElectionState>('elections/municipal/apply',{officeId,votingStartsAt:calendar.votingStartsAt}));
      setNote('Aday başvurun onaylandı.');
    } catch(error) {
      setNote(error instanceof AccountError?(applicationErrors[error.code]??error.message):'Aday başvurusu yapılamadı.');
    } finally {setPending(false);}
  };

  return <div className="government elections">
    <section className="shift-task" aria-label="Belediye başkanlığı seçim takvimi">
      <strong>Belediye başkanlığı seçimi · {calendar.round}. dönem</strong>
      <small>{phaseLabels[calendar.phase]} · Her {calendar.cycleDays} gerçek günde bir</small>
      <dl>
        <dt>Seçim ilanı</dt><dd><time dateTime={calendar.announcementAt}>{date.format(new Date(calendar.announcementAt))}</time></dd>
        <dt>Aday başvurusu son günü</dt><dd><time dateTime={calendar.applicationsCloseAt}>{date.format(new Date(calendar.applicationsCloseAt))}</time></dd>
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
            <li key={candidate.partyName}>{candidate.name} · {candidate.partyName}</li>
          )}</ul>:<small>Henüz onaylı aday yok.</small>}
          {calendar.myCandidacy===item.officeId&&<small>Aday başvurun onaylandı.</small>}
          {calendar.myNominations.includes(item.officeId)&&<button className="account-secondary"
            disabled={!calendar.applicationsOpen||pending} onClick={()=>void apply(item.officeId)}>Adaylığı onayla ve başvur</button>}
        </div>;
      })}
    </section>
  </div>;
}
