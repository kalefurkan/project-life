import {language,languages,t,t as tt} from './i18n';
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
    <details className="credits"><summary>{tt('s4fb19d8')}</summary><ul>{credits.map(line=><li key={line.id}>{line.text}</li>)}</ul></details>
    {onAccount&&<button type="button" className="account-secondary" onClick={onAccount}>{t('settings.account')}</button>}
  </div>;
}

export function HelpPanel({preview}:{preview:boolean}) {
  return <div className="company-form help-center">
    <details open><summary>{t('help.moving')}</summary><ul>
      <li>{tt('s099a70c')}</li>
      <li>{tt('s5f27eac')}</li>
      <li>{tt('s6163b23')}</li>
      <li>{tt('sb860bd7')}</li>
      <li>{tt('sb6fcb57')}</li>
      {preview&&<li>{tt('sc0bbd11')}</li>}
    </ul></details>
    <details><summary>{t('help.camera')}</summary><ul>
      <li>Tekerlek, iki parmak veya + / − ile yakınlaştır. Sonuna kadar uzaklaşınca bütün kent görünür.</li>
      <li>R veya ↻ ile kamerayı döndür.</li>
      <li>{tt('sd702278')}</li>
    </ul></details>
    <details><summary>{t('help.work')}</summary><ul>
      <li>{tt('s9d130f2')}</li>
      <li>{tt('s702f0b8')}</li>
      <li>{tt('sd6cc053')}</li>
    </ul></details>
    <details><summary>{t('help.social')}</summary><ul>
      <li>{tt('se9e7c74')}</li>
      <li>{tt('s53f2ba6')}</li>
    </ul></details>
  </div>;
}
