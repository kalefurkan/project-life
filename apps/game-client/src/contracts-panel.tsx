/** V2 karar 33: contracts between players. The money waits in escrow until the work is confirmed. */
import {useCallback,useEffect,useState} from 'react';
import type {SocialState} from '@life/shared';
import {contractRules} from '@life/game-config';
import {AccountError,request,submitAccount} from './account';
import {formatBalance} from './life';

type View={id:string;title:string;terms:string;amountMinor:number;status:string;dueAt:string;deliveredAt:string|null;mine:'proposer'|'other';iPay:boolean;partner:{id:string;name:string}};
const statusText:Record<string,string>={proposed:'Teklif bekliyor',active:'Devam ediyor',delivered:'Teslim edildi',completed:'Tamamlandı',disputed:'İtiraz var',declined:'Reddedildi',cancelled:'İptal edildi',refunded:'İade edildi'};
const problems:Record<string,string>={CONTRACT_SELF:'Kendinle sözleşme yapamazsın.',CONTRACT_UNKNOWN:'Bu sözleşme veya kişi bulunamadı.',CONTRACT_LIMIT:'En fazla 10 açık sözleşmen olabilir.',
  CONTRACT_FORBIDDEN:'Bu sözleşme senin değil.',CONTRACT_STATE:'Bu adım şu an yapılamaz.',CONTRACT_EXPIRED:'Teklifin süresi dolmuş.',
  CONTRACT_PAYER_FUNDS_LOW:'Ödeyecek kişinin bankasında yeterli para yok.',INSUFFICIENT_FUNDS:'Bankanda yeterli para yok.'};

export function ContractsPanel() {
  const [list,setList]=useState<View[]>();
  const [friends,setFriends]=useState<{id:string;name:string}[]>([]);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [other,setOther]=useState('');
  const [payer,setPayer]=useState<'me'|'other'>('me');
  const [title,setTitle]=useState('');
  const [terms,setTerms]=useState('');
  const [amount,setAmount]=useState('');
  const [hours,setHours]=useState('24');
  const load=useCallback(()=>request<{contracts:View[]}>('contracts').then(r=>setList(r.contracts)).catch(()=>setMessage('Sözleşmeler okunamadı.')),[]);
  useEffect(()=>{
    void load();
    request<SocialState>('social').then(s=>setFriends(s.friends.filter(f=>f.status==='friend').map(f=>({id:f.id,name:f.name})))).catch(()=>undefined);
  },[load]);
  const send=async(body:object,done:string)=>{
    setBusy(true);setMessage('');
    try {
      const r=await submitAccount<{contracts:View[]}>('contracts/action',body);
      setList(r.contracts);setMessage(done);return true;
    } catch(error) {
      setMessage(problems[(error as AccountError).code]??'Bu işlem yapılamadı.');return false;
    } finally {setBusy(false);}
  };
  const offer=async(event:React.FormEvent)=>{
    event.preventDefault();
    const minor=Math.round(Number(amount.replace(',','.'))*100);
    if(!other||!Number.isFinite(minor)||minor<1||minor>contractRules.maxMinor) {setMessage('Tutarı ve kişiyi kontrol et.');return;}
    if(await send({kind:'propose',otherId:other,payer,title,terms,amountMinor:minor,dueHours:Number(hours)},'Teklif gönderildi.')) {setTitle('');setTerms('');setAmount('');}
  };
  const button=(label:string,id:string,kind:string,done:string)=><button type="button" className="account-secondary" disabled={busy} onClick={()=>void send({kind,id},done)}>{label}</button>;
  const actions=(c:View)=>{
    const worker=!c.iPay;
    switch(c.status) {
      case 'proposed': return c.mine==='proposer'?button('Teklifi geri çek',c.id,'cancel','Teklif geri çekildi.')
        :<>{button('Kabul et',c.id,'accept','Sözleşme başladı.')}{button('Reddet',c.id,'decline','Teklif reddedildi.')}</>;
      case 'active': return worker?<>{button('Teslim ettim',c.id,'deliver','Teslim edildi. Onay bekleniyor.')}{button('Parayı iade et',c.id,'refund','Para iade edildi.')}</>
        :Date.parse(c.dueAt)<Date.now()?button('Parayı geri al',c.id,'claim_refund','Para geri alındı.'):null;
      case 'delivered': return worker?button('Parayı iade et',c.id,'refund','Para iade edildi.')
        :<>{button('Onayla ve öde',c.id,'confirm','Ödeme yapıldı.')}{button('İtiraz et',c.id,'dispute','İtiraz kaydedildi.')}</>;
      case 'disputed': return worker?button('Parayı iade et',c.id,'refund','Para iade edildi.'):button('Vazgeç ve öde',c.id,'release','Ödeme yapıldı.');
      default: return null;
    }
  };
  return <div className="contracts" aria-label="Sözleşmeler">
    <form onSubmit={offer} className="company-form" aria-label="Yeni sözleşme teklifi">
      <strong>Yeni sözleşme</strong>
      <label>Kiminle<select value={other} onChange={e=>setOther(e.target.value)}><option value="">Arkadaş seç</option>{friends.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <label>Parayı kim ödeyecek<select value={payer} onChange={e=>setPayer(e.target.value as 'me'|'other')}><option value="me">Ben öderim</option><option value="other">Karşı taraf öder</option></select></label>
      <label>Başlık<input value={title} maxLength={80} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Ne yapılacak<textarea value={terms} maxLength={500} onChange={e=>setTerms(e.target.value)}/></label>
      <label>Tutar (₺)<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <label>Süre (saat)<input inputMode="numeric" value={hours} onChange={e=>setHours(e.target.value)}/></label>
      <small>Para, karşı taraf kabul edince emanete alınır; iş onaylanınca yapana geçer. Teslimden sonra 72 saat yanıt verilmezse otomatik ödenir.</small>
      <button type="submit" disabled={busy||title.trim().length<3||terms.trim().length<3}>Teklif gönder</button>
    </form>
    <p role="status">{message}</p>
    {list?.length===0&&<p>Henüz sözleşmen yok.</p>}
    {list?.map(c=><section key={c.id} className="shift-task" aria-label={`Sözleşme ${c.title}`}>
      <strong>{c.title}</strong>
      <small>{c.partner.name} ile · {formatBalance(c.amountMinor)} · {c.iPay?'ödeyen sensin':'parayı sen alacaksın'} · {statusText[c.status]??c.status}</small>
      <small>{c.terms}</small>
      {actions(c)}
    </section>)}
  </div>;
}
