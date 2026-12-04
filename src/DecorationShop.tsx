import {useEffect,useState} from 'react';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {premiumCosmetics} from './cosmetics';
import {CosmeticArt} from './CosmeticArt';
import {requireCloud} from './stableData';
const ids=Object.fromEntries(Object.entries(premiumCosmetics).map(([id,item])=>[id,item.apple]));
type Transaction={id:string;signedTransaction:string};
const store=registerPlugin<{products:()=>Promise<{products:{id:string;price:string}[]}>;purchase:(options:{productId:string;accountId:string})=>Promise<Partial<Transaction>&{cancelled?:boolean;pending?:boolean}>;restore:()=>Promise<{transactions:Transaction[]}>;finish:(options:{id:string})=>Promise<void>}>('SaddleStore');
async function request(body:Record<string,unknown>){const {data,error}=await requireCloud().functions.invoke('decor-store',{body});if(error){let text='The shop could not be reached.';try{text=(await error.context?.json())?.error||text;}catch{}throw new Error(text);}return data;}
export function DecorationShop({userId,owned,onChange,kinds,itemIds,productAnchorPrefix}:{userId:string;owned:string[];onChange:()=>void;kinds?:string[];itemIds?:string[];productAnchorPrefix?:string}){
 const [prices,setPrices]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const native=Capacitor.getPlatform()==='ios';
 async function load(){
  setError('');
  setPrices({});
  try {
   const status=await request({action:'status',platform:native?'ios':'web'});
   const items=status.items as Record<string,{appleReady:boolean;webPrice?:string}>;
   if(native){
    const ready=Object.keys(ids).filter(id=>items?.[id]?.appleReady);
    if(!ready.length)throw new Error('App Store purchases are not configured yet.');
    const {products}=await store.products();
    const pricesByProduct=Object.fromEntries(products.map(product=>[product.id,product.price]));
    const available=ready.filter(id=>pricesByProduct[ids[id]]);
    if(!available.length)throw new Error('The App Store did not return any items for sale.');
    setPrices(Object.fromEntries(available.map(id=>[id,pricesByProduct[ids[id]]])));
   }else{
    setPrices(Object.fromEntries(Object.entries(items||{}).flatMap(([id,item])=>item.webPrice?[[id,item.webPrice]]:[])));
   }
  }catch(e){setError(e instanceof Error?e.message:'Shop unavailable.');}
 }
 async function verify(t:Transaction){await request({action:'apple',signedTransaction:t.signedTransaction});await store.finish({id:t.id});}
 useEffect(()=>{void load();const session=new URL(window.location.href).searchParams.get('checkout_session');if(!native&&session){setBusy(true);request({action:'confirmCheckout',session}).then(()=>{setNotice('Purchase verified. Your decoration is unlocked.');const url=new URL(window.location.href);url.searchParams.delete('checkout_session');window.history.replaceState(null,'',url);onChange();}).catch(e=>setError(e.message)).finally(()=>setBusy(false));}},[userId]);
 async function buy(item:string){if(busy)return;setBusy(true);setError('');setNotice('');try{if(native){const result=await store.purchase({productId:ids[item],accountId:userId});if(result.cancelled)return;if(result.pending){setNotice('Purchase awaiting Apple approval. Use Restore purchases after approval.');return;}if(!result.id||!result.signedTransaction)throw new Error('No verified purchase returned.');await verify(result as Transaction);setNotice('Purchased and unlocked for your rider account.');onChange();}else{const data=await request({action:'checkout',item});const url=new URL(data.url);if(url.protocol!=='https:'||url.hostname!=='checkout.stripe.com')throw new Error('Invalid checkout destination.');window.location.assign(url.href);}}catch(e){setError(e instanceof Error?e.message:'Purchase failed.');}finally{setBusy(false);}}
 return <section className="decoration-shop"><h3>{kinds?.includes('avatar')?'Rider avatar boutique':'Stable boutique'}</h3><p className="small muted">One-time purchases for your rider account, available across devices.</p><div className="decor-grid">{Object.keys(ids).filter(id=>(!kinds||kinds.includes(premiumCosmetics[id].kind))&&(!itemIds||itemIds.includes(id))).map(id=><div className="panel" key={id} id={productAnchorPrefix && productAnchorPrefix+id} tabIndex={productAnchorPrefix ? -1 : undefined}><CosmeticArt id={id} name={premiumCosmetics[id].name}/><strong>{premiumCosmetics[id].name}</strong><p className="small">{owned.includes(id)?'Owned':prices[id]||'Not on sale yet'}</p><button type="button" className="secondary" disabled={busy||owned.includes(id)||!prices[id]} onClick={()=>void buy(id)}>{owned.includes(id)?'Owned':prices[id]?`Buy · ${prices[id]}`:'Coming soon'}</button></div>)}</div><div className="button-row" style={{marginTop:16}}>{native&&<button type="button" className="text-button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{const restored=await store.restore();let restoredCount=0;for(const t of restored.transactions){await verify(t);restoredCount++;}onChange();setNotice(restoredCount?'Purchases restored to your account.':'No restorable purchases found for this Apple account.');}catch(e){setError(e instanceof Error?e.message:'Restore failed.');}finally{setBusy(false);}}}>Restore purchases</button>}<button type="button" className="text-button" disabled={busy} onClick={()=>{void load();onChange();}}>Refresh owned items</button></div>{error&&<p className="error-text" role="alert">{error}</p>}{notice&&<p className="message" role="status">{notice}</p>}</section>;
}
