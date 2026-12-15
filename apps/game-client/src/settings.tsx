import {language,languages,t} from './i18n';
import {GraphicsSettings} from './graphics-settings';
import {SoundSettings} from './sound-settings';
import {credits} from './credits';

export function SettingsPanel({onAccount}:{onAccount?:()=>void}) {
  return <div className="company-form">
    <SoundSettings/>
    <GraphicsSettings/>
    <label>{t('settings.language')}<select value={language} onChange={()=>undefined}>
      {Object.entries(languages).map(([id,item])=><option value={id} key={id}>{item.name}</option>)}
    </select></label>
    <details className="credits"><summary>Emeği geçenler</summary><ul>{credits.map(line=><li key={line.id}>{line.text}</li>)}</ul></details>
    {onAccount&&<button type="button" className="account-secondary" onClick={onAccount}>{t('settings.account')}</button>}
  </div>;
}

export function HelpPanel({preview}:{preview:boolean}) {
  return <div className="company-form help-center">
    <details open><summary>{t('help.moving')}</summary><ul>
      <li>WASD, yön tuşları veya D-pad ile yürü. Shift veya Koş düğmesiyle koş.</li>
      <li>Varış noktasına tıkla veya dokun.</li>
      <li>Eşyaların üstündeki düğmelere dokun: karakterin oraya yürür ve işi yapar. E tuşu en yakındakini seçer.</li>
      <li>Seçeneği çok olan yerler tek düğmeden liste olarak açılır.</li>
      <li>Süren bir işi bırakmak için yürü veya Vazgeç’e bas.</li>
      {preview&&<li>Bu önizlemede mahalleyi gezebilir ve dükkânlara girebilirsin. Hesap ve meslekler yerel oyun sunucusunu gerektirir.</li>}
    </ul></details>
    <details><summary>{t('help.camera')}</summary><ul>
      <li>Tekerlek, iki parmak veya + / − ile yakınlaştır. Sonuna kadar uzaklaşınca bütün kent görünür.</li>
      <li>R veya ↻ ile kamerayı döndür.</li>
      <li>Bulutların altındaki mahalleler geliştikçe açılır. Açık bir mahalleye haritadan dokunarak yürüyebilirsin.</li>
    </ul></details>
    <details><summary>{t('help.work')}</summary><ul>
      <li>İşler telefondaki İş ilanları’nda; hangi belge ve eğitimin gerektiği orada yazar.</li>
      <li>Para bankada durur; telefondaki Banka her yerden açılır.</li>
      <li>Üst bardaki cüzdan bankayı açar.</li>
    </ul></details>
    <details><summary>{t('help.social')}</summary><ul>
      <li>Sohbette serbest yazı yalnızca 18 yaşından büyüklere açıktır; iletişim bilgisi paylaşılamaz.</li>
      <li>Bir oyuncunun adına dokunarak arkadaş ekleyebilir, engelleyebilir veya bildirebilirsin.</li>
    </ul></details>
  </div>;
}
