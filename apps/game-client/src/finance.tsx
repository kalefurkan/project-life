import {useEffect,useState} from 'react';
import {creditScore,financeRules,instalmentOf,loanTotal,type DepositTerm,type LoanKind} from '@life/game-config';
import type {BankCommand,BankState} from '@life/shared';
import {AccountError,request,submitAccount} from './account';
import {parseMoney} from './business';
import {formatBalance} from './life';

const lira=(minor:number)=>`₺ ${formatBalance(minor)}`;
type Answer={state:BankState;recipient:string|null};

/** §16: everything past deposit and withdraw. All of it is game money; nothing converts to real money. */
export function FinancePanel({onChange}:{onChange:()=>void}) {
  const [state,setState]=useState<BankState>();
  const [note,setNote]=useState(''), [busy,setBusy]=useState(false);
  const [to,setTo]=useState(''), [sendAmount,setSendAmount]=useState('');
  const [term,setTerm]=useState<DepositTerm>('short'), [saveAmount,setSaveAmount]=useState('');
  const [loan,setLoan]=useState<LoanKind>('personal'), [days,setDays]=useState<number>(financeRules.loans.personal.days[0]), [loanAmount,setLoanAmount]=useState('');
  useEffect(()=>{
    const abort=new AbortController();
    request<BankState>('bank',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted) setState(value);}).catch(()=>undefined);
    return ()=>abort.abort();
  },[]);
  if(!state) return <p className="account-description" role="status">Banka bilgileri yükleniyor…</p>;
  const send=(command:BankCommand,done:(answer:Answer)=>string)=>{
    setBusy(true);setNote('');
    submitAccount<Answer>('bank/action',command).then(answer=>{setState(answer.state);setNote(done(answer));onChange();})
      .catch(error=>setNote(error instanceof AccountError?error.message:'İşlem yapılamadı.')).finally(()=>setBusy(false));
  };
  const rule=financeRules.loans[loan], borrow=parseMoney(loanAmount), save=parseMoney(saveAmount), give=parseMoney(sendAmount);
  return <div className="finance">
    <dl className="bank-balances">
      <div><dt>Hesap numaran</dt><dd className="finance-no">{state.accountNo}</dd></div>
      <div><dt>Kredi notu</dt><dd>{state.score}</dd></div>
    </dl>
    <label className="admin-check"><input type="checkbox" checked={state.salaryToBank} disabled={busy}
      onChange={event=>send({kind:'salary_account',on:event.target.checked},answer=>answer.state.salaryToBank?'Maaşın artık bankaya yatacak.':'Maaşın cüzdanına ödenecek.')}/> Maaş hesabı: ücretler bankaya yatsın</label>

    <section className="shift-task" aria-label="Para transferi">
      <strong>Para transferi</strong>
      <label>Alıcının hesap numarası<input value={to} maxLength={30} onChange={event=>setTo(event.target.value)} placeholder="PL 0000 0000 0000 0000"/></label>
      <label>Gönderilecek tutar (₺)<input value={sendAmount} inputMode="decimal" onChange={event=>setSendAmount(event.target.value)} placeholder="0,00"/></label>
      <small>Bugün gönderilen {lira(state.sentTodayMinor)} / {lira(financeRules.transferDailyMinor)}</small>
      <button type="button" className="account-primary" disabled={busy||give<1||to.trim().length<8}
        onClick={()=>send({kind:'transfer',to,amountMinor:give},answer=>`${lira(give)} ${answer.recipient} adlı kişiye gönderildi.`)}>Gönder</button>
    </section>

    <section className="shift-task" aria-label="Vadeli mevduat">
      <strong>Vadeli mevduat</strong>
      {state.deposits.map(item=><small key={item.id}>{financeRules.deposit.terms[item.term].name}: {lira(item.amountMinor)} + faiz {lira(item.interestMinor)} · {item.daysLeft>0?`${item.daysLeft} gün kaldı`:'bugün doluyor'}</small>)}
      <label>Vade<select value={term} onChange={event=>setTerm(event.target.value as DepositTerm)}>
        {(Object.keys(financeRules.deposit.terms) as DepositTerm[]).map(id=>{const item=financeRules.deposit.terms[id];
          return <option key={id} value={id}>{item.name} · %{Math.round(item.rate*100)} faiz</option>;})}
      </select></label>
      <label>Mevduat tutarı (₺)<input value={saveAmount} inputMode="decimal" onChange={event=>setSaveAmount(event.target.value)} placeholder="0,00"/></label>
      <small>En az {lira(financeRules.deposit.minMinor)}; para banka bakiyenden ayrılır, vade dolunca faiziyle geri gelir.</small>
      <button type="button" className="account-secondary" disabled={busy||save<1}
        onClick={()=>send({kind:'open_deposit',term,amountMinor:save},()=>'Vadeli hesap açıldı.')}>Vadeli hesap aç</button>
    </section>

    <section className="shift-task" aria-label="Krediler">
      <strong>Krediler</strong>
      <small>Kredi notu ödeme geçmişinden gelir: zamanında {state.history.onTime} taksit, geciken {state.history.missed}. Limitler son {financeRules.incomeDays} günlük gelirine göre hesaplanır.</small>
      {state.loans.map(item=>{const left=item.totalMinor-item.paidMinor;
        return <div className="finance-loan" key={item.id}>
          <small><b>{financeRules.loans[item.kind].name}</b> · kalan {lira(left)} · günlük taksit {lira(item.instalmentMinor)}{item.overdueMinor>0&&` · gecikmiş ${lira(item.overdueMinor)} (sonraki ücretinden kesilecek)`}</small>
          <button type="button" className="account-secondary" disabled={busy} onClick={()=>send({kind:'repay',id:item.id,amountMinor:left},()=>'Kredi kapatıldı.')}>Kalanı öde</button>
        </div>;})}
      <label>Kredi türü<select value={loan} onChange={event=>{const next=event.target.value as LoanKind;setLoan(next);setDays(financeRules.loans[next].days[0]);}}>
        {(Object.keys(financeRules.loans) as LoanKind[]).map(id=><option key={id} value={id}>{financeRules.loans[id].name}{financeRules.loans[id].open?` · limit ${lira(state.limits[id])}`:' · kapalı'}</option>)}
      </select></label>
      {!rule.open?<small>{rule.closedNote}</small>:loan==='mortgage'?<small>Konut kredisi, mülk satın alırken Mülkler ekranından kullanılır; para doğrudan satıcıya gider.</small>:loan==='vehicle'?<small>Taşıt kredisi, araç alırken otoparktaki galeriden kullanılır.</small>:<>
        <label>Vade (gün)<select value={days} onChange={event=>setDays(Number(event.target.value))}>{rule.days.map(item=><option key={item} value={item}>{item} gün</option>)}</select></label>
        <label>Kredi tutarı (₺)<input value={loanAmount} inputMode="decimal" onChange={event=>setLoanAmount(event.target.value)} placeholder="0,00"/></label>
        <small>%{Math.round(rule.rate*100)} sabit faiz{borrow>0&&` · toplam geri ödeme ${lira(loanTotal(borrow,loan))} · günlük ${lira(instalmentOf(borrow,loan,days))}`}{loan==='commercial'&&' · şirket hesabına yatar, taksitler şirket hesabından alınır'}</small>
        <button type="button" className="account-secondary" disabled={busy||borrow<1}
          onClick={()=>send({kind:'take_loan',loan,amountMinor:borrow,days},()=>`${rule.name} kullanıldı.`)}>Kredi çek</button>
      </>}
      {state.score<financeRules.score.needed&&<small>Kredi için en az {financeRules.score.needed} not gerekir (başlangıç {creditScore(0,0)}).</small>}
    </section>
    {state.company&&<dl className="bank-balances"><div><dt>Şirket hesabı · {state.company.name}</dt><dd>{lira(state.company.balanceMinor)}</dd></div><div><dt>IBAN</dt><dd className="finance-no">{state.company.accountNo}</dd></div></dl>}
    <small className="account-description">Oyun parası gerçek paraya çevrilemez; ödenmeyen kredi yalnızca oyun içindeki ücretlerden alınır.</small>
    {note&&<p className="account-description" role="status">{note}</p>}
  </div>;
}
