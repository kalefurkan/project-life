/**
 * §43: the app shell. Inside Capacitor the native side injects `window.Capacitor` and its plugins, so nothing here is
 * imported from a package: in a browser every call is a no-op and the web behaviour stays as it was.
 */
type Listener={remove:()=>Promise<void>|void};
type Plugin=Record<string,(...args:any[])=>any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Shell={isNativePlatform?:()=>boolean;getPlatform?:()=>string;Plugins?:Record<string,Plugin|undefined>};
const shell=()=>(window as unknown as {Capacitor?:Shell}).Capacitor;
export const isNative=()=>Boolean(shell()?.isNativePlatform?.());
export const platformName=()=>shell()?.getPlatform?.()??'web';
const plugin=(name:string)=>isNative()?shell()?.Plugins?.[name]:undefined;

/** The app went to the background or came back. The scene stops drawing; the room reconnects on return. */
export function installLifecycle() {
  const back=()=>window.dispatchEvent(new Event('life-background')), front=()=>window.dispatchEvent(new Event('life-foreground'));
  const app=plugin('App');
  const added:Promise<Listener>[]=[];
  if(app?.addListener) added.push(app.addListener('appStateChange',(state:{isActive:boolean})=>state.isActive?front():back()));
  const network=plugin('Network');
  if(network?.addListener) added.push(network.addListener('networkStatusChange',(status:{connected:boolean})=>{if(status.connected) window.dispatchEvent(new Event('online'));}));
  // The browser's own events cover the web and a WebView that lacks the plugins.
  document.addEventListener('visibilitychange',()=>window.dispatchEvent(new Event(document.hidden?'life-background':'life-foreground')));
  return ()=>{for(const listener of added) void listener.then(item=>item.remove());};
}

/** Status bar and keyboard: the page draws under the status bar, `env(safe-area-inset-*)` keeps controls clear of it. */
export function installShell() {
  if(!isNative()) return;
  document.documentElement.dataset.native=platformName();
  void plugin('StatusBar')?.setOverlaysWebView?.({overlay:true});
  void plugin('StatusBar')?.setStyle?.({style:'DARK'});
}

/** Asks for permission and gives the device token to the server; the server sends nothing until it has provider keys. */
export async function registerPush(send:(token:string,platform:string)=>Promise<unknown>) {
  const push=plugin('PushNotifications');
  if(!push) return false;
  const granted=(await push.checkPermissions?.())?.receive==='granted'||(await push.requestPermissions?.())?.receive==='granted';
  if(!granted) return false;
  await push.addListener?.('registration',(token:{value:string})=>void send(token.value,platformName()));
  await push.register?.();
  return true;
}
