/**
 * §43: one door for buying premium stars on a phone. A store plugin (see MOBILE.md) is expected under the name
 * `Purchases` with `purchase({product})` answering a receipt; the server checks the receipt (`/api/premium/purchase`).
 * Until the store accounts exist, no such plugin is installed and the shop stays closed.
 */
import {isNative} from './platform';
type Store={purchase:(input:{product:string})=>Promise<{receipt:string}>};
const store=()=>isNative()?(window as unknown as {Capacitor?:{Plugins?:{Purchases?:Store}}}).Capacitor?.Plugins?.Purchases:undefined;
export const nativePurchaseAvailable=()=>Boolean(store());
export async function buyNative(product:string,verify:(receipt:string)=>Promise<unknown>) {
  const shop=store();
  if(!shop) return false;
  const {receipt}=await shop.purchase({product});
  await verify(receipt);
  return true;
}
