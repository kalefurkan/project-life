import {lazy,Suspense,useEffect,useRef,useState,type FormEvent} from 'react';
import {ageMilestones,brand,characterChoices,educationLevels,outfits,rules,starterProfile,topColor} from '@life/game-config';
import type {AccountSession} from '@life/shared';

const CharacterPreview=lazy(()=>import('./character-preview'));
const defaultLook:Record<string,string>=Object.fromEntries(Object.entries(characterChoices).map(([key,choice])=>[key,choice.options[0]]));

const messages:Record<string,string>={
  SHIFT_ACTIVE:'Zaten açık bir vardiyan var.',
  SHIFT_DAY_DONE:'Bugünün ücreti zaten bordroya işlendi.',
  SHIFT_CHANGED:'Vardiya adımı değişti. Paneli kontrol et.',
  SHIFT_EARLY:'Kayıt henüz hazır değil.',
  SHIFT_WRONG_FOLDER:'Bu kayıt için başka bir klasör seç.',
  COMPANY_STOCK_FULL:'Yeni üretim için depoda yeterli yer yok.',
  COMPANY_STOCK_EMPTY:'Satılacak paket yok.',
  COMPANY_DEMAND_FILLED:'Mahallenin bugünkü talebi karşılandı.',
  PRODUCTION_FUNDS_LOW:'Ücret rezervi ayrıldıktan sonra üretim için yeterli para kalmıyor.',
  COMPANY_BALANCE_LIMIT:'Şirket hesabı bakiye sınırına ulaştı.',
  COMPANY_FORBIDDEN:'Bu işlem için departman sorumlusu yetkisi gerekiyor.',
  INVALID_COMPANY_ROLE:'Genel departmana yalnızca çalışan rolü atanabilir.',
  INVALID_INPUT:'Alanları kontrol edip tekrar dene.',
  INVALID_CREDENTIALS:'E-posta veya parola yanlış.',
  EMAIL_IN_USE:'Bu e-posta zaten kayıtlı. Giriş yapabilirsin.',
  INVALID_NAME:'Karakterin adını ve soyadını harflerle yaz.',
  TRY_LATER:'Çok fazla deneme yapıldı. Bir dakika sonra tekrar dene.',
  SERVICE_ERROR:'Hesap servisine ulaşılamadı. Tekrar dene.',
  SIGN_IN:'Oturumun sona erdi. Yeniden giriş yap.',
  CHARACTER_REQUIRED:'Önce karakterini oluştur.',
  INSUFFICIENT_FUNDS:'Bunun için yeterli oyun paran yok.',
  ITEM_MISSING:'Bu ürün çantanda bulunmuyor.',
  NEEDS_FULL:'Bu ürünün etkilediği ihtiyaçlar zaten dolu.',
  ACTION_CONFLICT:'İşlem kimliği başka bir işlemde kullanıldı.',
  CONSTRUCTION_ACTIVE:'Önce açık şantiye işini tamamla.',
  CONSTRUCTION_MISSING:'Bu şantiye işi artık açık değil.',
  CONSTRUCTION_MATERIAL:'Bu adımda başka bir malzeme gerekiyor.',
  CONSTRUCTION_CARRYING:'Önce taşıdığın malzemeyi bırak.',
  CONSTRUCTION_PICK_FIRST:'Önce depodan malzemeyi al.',
  CONSTRUCTION_EARLY:'Malzemeyi bırakmak için taşıma süresini tamamla.',
  OFFICE_ACTIVE:'Önce açık ofis vardiyanı tamamla.',
  OFFICE_MISSING:'Bu ofis vardiyası artık açık değil.',
  OFFICE_RANK_REQUIRED:'Arşiv görevi için Ofis çalışanı rütbesine ulaş.',
  OFFICE_DOCUMENT:'Sıradaki belge farklı. Görev durumu yenilendi.',
  OFFICE_FOLDER:'Bu belge için başka bir klasör seç.',
  OFFICE_INCOMPLETE:'Ücreti almak için tüm belgeleri sınıflandır.',
  OFFICE_EARLY:'Vardiya süresi henüz dolmadı.',
  BARBER_ACTIVE:'Önce açık saç kesimini tamamla.',
  BARBER_MISSING:'Bu müşteri talebi artık açık değil.',
  BARBER_WRONG_STYLE:'Seçtiğin model müşterinin isteğiyle eşleşmiyor.',
  BARBER_STYLE_SET:'Bu talep için model zaten seçildi.',
  BARBER_STYLE_REQUIRED:'İşleme başlamadan önce müşterinin istediği modeli seç.',
  BARBER_WRONG_TOOL:'Bu aşama için başka bir alet seç.',
  BARBER_STEPS_DONE:'Kesim aşamaları zaten tamamlandı.',
  BARBER_STEPS_REQUIRED:'Ücreti almak için kesimin tüm aşamalarını tamamla.',
  BARBER_EARLY:'Kesim süresi henüz dolmadı.',
  DELIVERY_ACTIVE:'Önce elindeki paketi teslim et.',
  DELIVERY_MISSING:'Bu sipariş artık açık değil.',
  DELIVERY_ADDRESS:'Paket farklı bir adrese ait.',
  DELIVERY_EARLY:'Paket henüz teslim edilemez.',
  WORK_ACTIVE:'Zaten devam eden bir raf düzenleme işin var.',
  WORK_MISSING:'Önce raf düzenleme işini başlat.',
  WORK_EARLY:'Raf düzenleme süresi henüz dolmadı.',
  WORK_RANK_REQUIRED:'Fiyat kontrolü için Market görevlisi rütbesine ulaş.',
  WORK_TASK_MISMATCH:'Bu işlem açık vardiyadaki göreve ait değil.',
  WRONG_PRICE:'Etiket katalog fiyatıyla eşleşmiyor. Başka bir etiket seç.',
  WRONG_SHELF:'Bu ürün başka bir rafa ait. Rafı tekrar seç.',
  STOCK_CHANGED:'Sıradaki ürün değişti. Görev durumu güncellendi.',
  STOCK_INCOMPLETE:'Ücret almak için önce tüm ürünleri kontrol et.',
  NEEDS_LOW:'Bu işe başlamak için daha fazla tokluk, su veya enerji gerekiyor.',
  WRONG_PLACE:'Bu işlem için görevin geçtiği yerde olmalısın.',
  TOO_YOUNG:'Karakterinin yaşı bunun için yetmiyor.',
  COMPANY_EXISTS:'Zaten bir şirketin var.',
  NAME_TAKEN:'Bu şirket adı kullanılıyor.',
  EMPLOYED:'Önce işinden ayrılmalısın.',
  COMPANY_REQUIRED:'Bu işlem için bir şirketin olmalı.',
  RESERVE_REQUIRED:'Bu tutar ücret rezervi olarak şirkette kalmalı.',
  RESERVE_LOW:'Şirket hesabında bu kişi için yeterli ücret rezervi yok. Önce şirkete para yatır.',
  LISTING_LIMIT:'Açık ilan sınırına ulaştın. Birini kapat.',
  LISTING_MISSING:'Bu ilan artık açık değil.',
  LISTING_FULL:'Bu ilanın kontenjanı doldu.',
  OWN_COMPANY:'Kendi şirketinin ilanına başvuramazsın.',
  APPLICATION_LIMIT:'Bekleyen başvuru sınırına ulaştın.',
  ALREADY_APPLIED:'Bu ilana zaten başvurdun.',
  APPLICATION_MISSING:'Bu başvuru artık bekleyen durumda değil.',
  ALREADY_EMPLOYED:'Aday başka bir yerde çalışıyor.',
  APPLICANT_IS_OWNER:'Aday kendi şirketini yönetiyor.',
  STAFF_LIMIT:'Çalışan sınırına ulaştın.',
  STAFF_MISSING:'Bu çalışan artık şirkette değil.',
  NOT_EMPLOYED:'Şu an bir işte çalışmıyorsun.',
  INVALID_TITLE:'Pozisyon adını harf ve rakamlarla yaz.',
  ACTIVITY_ACTIVE:'Önce süren faaliyeti bitir.',
  ACTIVITY_MISSING:'Bu faaliyet artık açık değil.',
  ACTIVITY_EARLY:'Faaliyet henüz bitmedi.',
  HEALTH_LOW:'Sağlığın düşük. Önce spor yap veya uyu.',
  HYGIENE_LOW:'Hijyenin düşük. Önce duş al.',
  STRESS_HIGH:'Stresin çok yüksek. Önce dinlen veya uyu.',
  CLOTHES_MISSING:'Bu kıyafet gardırobunda yok.',
  QUEST_OPEN:'Bu görev henüz tamamlanmadı.',
  APPRENTICESHIP_TAKEN:'Zaten bir çıraklık seçtin.',
  APPRENTICESHIP_MISSING:'Önce bir çıraklık seç.',
  APPRENTICESHIP_OPEN:'Belge için kalan görevleri tamamla.',
  TOO_OLD:'Çıraklığa 18 yaşından önce başlanır.',
  RETIRED:'Emeklisin. Çalışmak için profilinden çalışmaya dön.',
  RETIRE_BUSY:'Emekli olmadan önce açık işini tamamla ve şirketten ayrıl.',
  NOT_RETIRED:'Emekli maaşı için önce emekli olmalısın.',
  STAFF_TOO_YOUNG:'Sorumlu en az 18, direktör en az 25 yaşında olmalı.',
  WALLET_LIMIT:'Cüzdan sınırına ulaştın.',
};

export class AccountError extends Error {
  constructor(readonly code:string) {
    super(messages[code] ?? messages.SERVICE_ERROR);
  }
}

export async function request<T>(path:string,options:RequestInit={}) {
  let response:Response;
  try {
    response=await fetch('/api/'+path,{...options,cache:'no-store'});
  } catch {
    throw new AccountError('SERVICE_ERROR');
  }
  if(!response.ok) {
    const payload=await response.json().catch(()=>({}));
    throw new AccountError(payload.code ?? 'SERVICE_ERROR');
  }
  if(response.status===204) return undefined as T;
  return response.json() as Promise<T>;
}

export function loadAccount(signal?:AbortSignal) {
  return request<AccountSession>('session',{signal}).catch(error=>{
    if(error instanceof AccountError && error.code==='SIGN_IN') return null;
    throw error;
  });
}

export function submitAccount<T>(path:string,body?:object) {
  return request<T>(path,{
    method:'POST',
    headers:body ? {'Content-Type':'application/json','X-Life-Request':'1'} : {'X-Life-Request':'1'},
    body:body ? JSON.stringify(body) : undefined,
  });
}

type DialogProps = {
  session:AccountSession|null;
  onSession:(value:AccountSession|null)=>void;
  onDismiss:()=>void;
};

export function AccountDialog({session,onSession,onDismiss}:DialogProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [outfit,setOutfit]=useState<string>(outfits[0].id);
  const [look,setLook]=useState(defaultLook);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{dialog.current?.showModal();},[]);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(working) return;
    setWorking(true);
    setError('');
    const data=new FormData(event.currentTarget);
    const path=session?'character':mode;
    const body=session
      ? {name:String(data.get('name')),outfit,customization:look}
      : {email:String(data.get('email')).trim(),password:String(data.get('password'))};
    try {
      const next=await submitAccount<AccountSession>(path,body);
      onSession(next);
      if(next.character) onDismiss();
    } catch(error) {
      if(error instanceof AccountError && error.code==='CHARACTER_EXISTS') {
        const current=await loadAccount().catch(()=>null);
        if(current?.character) {onSession(current);onDismiss();return;}
      }
      if(error instanceof AccountError && error.code==='SIGN_IN') onSession(null);
      setError(error instanceof AccountError ? error.message : messages.SERVICE_ERROR);
    } finally {
      setWorking(false);
    }
  }

  async function logout() {
    setWorking(true);
    setError('');
    try {
      await submitAccount<void>('logout');
      onSession(null);
      onDismiss();
    } catch(error) {
      setError(error instanceof AccountError ? error.message : messages.SERVICE_ERROR);
    } finally {
      setWorking(false);
    }
  }

  const title=session?.character?'Hesabım':session?'Karakterini oluştur':mode==='login'?'Mahalleye giriş':'Hesap oluştur';
  return <dialog ref={dialog} className={session?'account-dialog character-dialog':'account-dialog'} aria-labelledby="account-title"
    onCancel={event=>{event.preventDefault();if(!working)onDismiss();}}>
    <div className="dialog-head">
      <h2 id="account-title">{title}</h2>
      <button type="button" onClick={onDismiss} disabled={working} aria-label="Kapat">×</button>
    </div>
    {session?.character ? <div className="character-editor">
      <Suspense fallback={<p role="status">3B model yükleniyor…</p>}>
        <CharacterPreview look={session.character.customization??{}} shirt={topColor(session.character.outfit)}/>
      </Suspense>
      <div className="character-fields">
      <p className="account-description">{session.email}</p>
      <p><strong>{session.character.name}</strong> · {session.character.age} yaş</p>
      <p>{[...ageMilestones].reverse().find(stage=>session.character!.age>=stage.min)?.label}</p>
      <ul>
        <li>Başlangıç şehri · {session.character.customization?.hometown??'Çınar'}</li>
        <li>Geçmiş · {session.character.customization?.background??'Mahalle sakini'}</li>
        <li>{educationLevels.basic}</li>
        <li>{starterProfile.lodging}</li>
        {starterProfile.items.map(item=><li key={item}>{item}</li>)}
        <li>Banka hesabı</li>
      </ul>
      <button className="account-secondary" type="button" disabled={working} onClick={logout}>Çıkış yap</button>
      </div>
    </div> : <form key={session?'character':mode} onSubmit={submit}>
      {session ? <div className="character-editor">
        <Suspense fallback={<p role="status">3B model yükleniyor…</p>}>
          <CharacterPreview look={look} shirt={topColor(outfit)}/>
        </Suspense>
        <div className="character-fields">
        <p className="account-description">{brand.district} · {rules.startAge} yaş</p>
        <label>Ad ve soyad<input name="name" autoComplete="off" required minLength={3} maxLength={40} placeholder="Deniz Kaya"/></label>
        <fieldset className="character-section">
          <legend>Yüz ve vücut</legend>
          <div className="character-options">
            {Object.entries(characterChoices).filter(([key])=>key!=='hometown'&&key!=='background').map(([key,choice])=><label key={key}>{choice.label}
              <select name={key} value={look[key]} onChange={event=>setLook({...look,[key]:event.currentTarget.value})}>
                {choice.options.map(option=><option key={option}>{option}</option>)}
              </select>
            </label>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>Başlangıç kıyafeti</legend>
          <div className="outfits">{outfits.map(option=><label key={option.id}>
            <input type="radio" name="outfit" value={option.id} checked={outfit===option.id} onChange={()=>setOutfit(option.id)}/>
            <span className="outfit-swatch" style={{background:'#'+option.color.toString(16)}}/>
            <span>{option.label}</span>
          </label>)}</div>
        </fieldset>
        <fieldset className="character-section">
          <legend>Başlangıç hikâyesi</legend>
          <div className="character-options">
            {(['hometown','background'] as const).map(key=><label key={key}>{characterChoices[key].label}
              <select name={key} value={look[key]} onChange={event=>setLook({...look,[key]:event.currentTarget.value})}>
                {characterChoices[key].options.map(option=><option key={option}>{option}</option>)}
              </select>
            </label>)}
          </div>
        </fieldset>
        </div>
      </div> : <>
        <p className="account-description">Karakterini kaydet ve bir sonraki girişinde mahalleye onunla dön.</p>
        <label>E-posta<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
        <label>Parola<input name="password" type="password" required maxLength={128}
          minLength={mode==='register'?8:1} autoComplete={mode==='register'?'new-password':'current-password'}/></label>
        {mode==='register'&&<small>En az 8 karakter kullan.</small>}
      </>}
      <button className="account-primary" type="submit" disabled={working}>
        {working?'İşleniyor…':session?'Mahalleye katıl':mode==='login'?'Giriş yap':'Kayıt ol'}
      </button>
      {session
        ? <button className="account-secondary" type="button" disabled={working} onClick={logout}>Çıkış yap</button>
        : <button className="account-secondary" type="button" disabled={working}
          onClick={()=>{setMode(mode==='login'?'register':'login');setError('');}}>
          {mode==='login'?'Yeni hesap oluştur':'Zaten hesabım var'}
        </button>}
    </form>}
    {error&&<p className="account-error" role="alert">{error}</p>}
  </dialog>;
}
