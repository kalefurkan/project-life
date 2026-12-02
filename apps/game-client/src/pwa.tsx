import {useEffect,useState} from 'react';

type InstallPrompt=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};

export function PwaStatus() {
  const [online,setOnline]=useState(navigator.onLine);
  const [install,setInstall]=useState<InstallPrompt>();
  const [installed,setInstalled]=useState(false);
  const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);

  useEffect(()=>{
    const onOnline=()=>setOnline(true),onOffline=()=>setOnline(false);
    const onInstall=(event:Event)=>{event.preventDefault();setInstall(event as InstallPrompt);};
    const onInstalled=()=>{setInstalled(true);setInstall(undefined);};
    window.addEventListener('online',onOnline);
    window.addEventListener('offline',onOffline);
    window.addEventListener('beforeinstallprompt',onInstall);
    window.addEventListener('appinstalled',onInstalled);
    if('serviceWorker' in navigator&&import.meta.env.PROD) {
      const base=new URL(import.meta.env.BASE_URL,window.location.href);
      navigator.serviceWorker.register(new URL('sw.js',base),{scope:import.meta.env.BASE_URL}).catch(error=>{
        console.warn('Çevrimdışı oyun önbelleği kurulamadı.',error);
      });
      if(navigator.storage?.persist) void navigator.storage.persist().catch(()=>false);
    }
    if(window.matchMedia('(display-mode: standalone)').matches||('standalone' in navigator&&Boolean((navigator as Navigator&{standalone?:boolean}).standalone))) setInstalled(true);
    return ()=>{
      window.removeEventListener('online',onOnline);
      window.removeEventListener('offline',onOffline);
      window.removeEventListener('beforeinstallprompt',onInstall);
      window.removeEventListener('appinstalled',onInstalled);
    };
  },[]);

  async function installApp() {
    if(!install) return;
    await install.prompt();
    await install.userChoice;
    setInstall(undefined);
  }

  if(online&&!install&&!installed&&!appleMobile) return null;
  return <div className="pwa-status" role="status" aria-live="polite">
    {!online?<span>Çevrimdışısın · Misafir mahallesi kullanılabilir</span>:installed?<span>Project Life yüklü</span>:null}
    {online&&appleMobile&&!installed&&!install&&<span>Yüklemek için Paylaş → Ana Ekrana Ekle</span>}
    {install&&<button type="button" onClick={()=>void installApp()}>Uygulamayı yükle</button>}
  </div>;
}
