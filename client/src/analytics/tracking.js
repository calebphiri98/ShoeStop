import API_URL from '../config/api';
import {classifySource} from './source';
import {basicEvent,setBasicContext,resetBasicCheckout} from './basicTracking';
const CONSENT='shoestop.analytics.consent.v1', VISITOR='shoestop.analytics.visitor.v1', SESSION='shoestop.analytics.session.v1';
const pages=new Set(['/','/shop','/checkout','/login','/signup','/dashboard']);
let consentMemory=null, visitorMemory=null, sessionMemory=null, queue=[], timer, context={page:'/',cartCount:0,role:null,token:null}, sending=false;
const read=(store,key)=>{try{return window[store].getItem(key);}catch{return null;}};
const write=(store,key,value)=>{try{window[store].setItem(key,value);}catch{/* blocked storage */}};
const remove=(store,key)=>{try{window[store].removeItem(key);}catch{/* blocked storage */}};
export const getConsent=()=>read('localStorage',CONSENT)??consentMemory;
const permitted=()=>getConsent()==='yes'&&context.role!=='admin'&&pages.has(context.page)&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl;
export const privacySignal=()=>navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true;
const uuid=()=>globalThis.crypto?.randomUUID?.();
const entrySource=typeof window==='undefined'?'Direct / unknown':classifySource(new URLSearchParams(window.location.search).get('utm_source'),document.referrer,window.location.origin);
function device(){const ua=navigator.userAgent||'';return /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'Tablet':/Mobi|iPhone|iPod|Android/i.test(ua)?'Mobile':ua?'Desktop':'Unknown';}
function session(){
  if(!permitted())return null;
  const now=Date.now();
  let v=visitorMemory||read('localStorage',VISITOR);if(!v){v=uuid();if(!v)return null;write('localStorage',VISITOR,v);}visitorMemory=v;
  let old=sessionMemory; if(!old){try{old=JSON.parse(read('sessionStorage',SESSION));}catch{/* invalid storage */}}
  if(!old?.id||old.visitor!==v||now-old.last>30*60*1000){const id=uuid();if(!id)return null;old={id,visitor:v,last:now,source:entrySource,seen:[],checkout:false,checkoutStartedAt:null};}
  old.last=now;sessionMemory=old;write('sessionStorage',SESSION,JSON.stringify(old));return old;
}
function persist(s){sessionMemory=s;write('sessionStorage',SESSION,JSON.stringify(s));}
function clearTracking(){queue=[];clearTimeout(timer);timer=null;visitorMemory=null;sessionMemory=null;remove('localStorage',VISITOR);remove('sessionStorage',SESSION);}
export function setConsent(value){
  consentMemory=value;write('localStorage',CONSENT,value);
  if(value!=='yes')clearTracking();
  window.dispatchEvent(new Event('shoestop:analytics-consent'));
}
if(typeof window!=='undefined')window.addEventListener('storage',event=>{
  if(event.key===CONSENT||event.key===null){consentMemory=read('localStorage',CONSENT);if(consentMemory!=='yes')clearTracking();window.dispatchEvent(new Event('shoestop:analytics-consent'));}
});
export function setTrackingContext(next){
  if(next.role==='admin'||!pages.has(next.page)){queue=[];clearTimeout(timer);timer=null;}
  context=next;setBasicContext(next);
}
function schedule(){if(!timer)timer=setTimeout(()=>{timer=null;void flush();},1200);}
function add(type,fields={}){const s=session(),id=uuid();if(!s||!id)return false;queue.push({session:s.id,visitor:s.visitor,source:s.source,event:{id,type,...fields}});if(queue.length>150)queue.shift();schedule();return true;}
export function trackPage(){basicEvent('page_view');add('page_view');}
export function trackCart(count){if(!count)resetBasicCheckout();if(!count&&sessionMemory?.checkout){sessionMemory.checkout=false;sessionMemory.checkoutStartedAt=null;persist(sessionMemory);}add('cart_state',{cartCount:count});}
export function trackProductView(productId){basicEvent('product_view',productId);const s=session();if(!s||s.seen?.includes(productId))return;if(add('product_view',{productId})){s.seen=[...(s.seen||[]),productId].slice(-2000);persist(s);}}
export function trackCartAdd(productId){basicEvent('cart_add',productId);add('cart_add',{productId});}
export function trackWhatsApp(productId){basicEvent('whatsapp_click',productId);add('whatsapp_click',{productId});}
export function trackCheckout(){basicEvent('checkout_start');const s=session();if(!s||s.checkout)return;if(add('checkout_start')){s.checkout=true;s.checkoutStartedAt=Date.now();persist(s);}}
export function trackOrder(orderId,orderKey){const s=session();const elapsed=s?.checkoutStartedAt?Math.round((Date.now()-s.checkoutStartedAt)/1000):null;const checkoutSeconds=elapsed!==null&&elapsed>=0&&elapsed<=1800?elapsed:null;if(add('order_placed',{orderId,orderKey,checkoutSeconds})){if(sessionMemory){sessionMemory.checkout=false;sessionMemory.checkoutStartedAt=null;persist(sessionMemory);}}}
export async function flush(heartbeat=false){
  if(!permitted()||sending)return;
  const current=heartbeat?session():null;
  if(!queue.length&&!current)return;
  const first=queue[0], s=first||{session:current.id,visitor:current.visitor,source:current.source};
  const batch=queue.filter(x=>x.session===s.session).slice(0,30);const ids=new Set(batch.map(x=>x.event.id));queue=queue.filter(x=>!ids.has(x.event.id));
  sending=true;
  try{
    const response=await fetch(`${API_URL}/api/analytics/events`,{method:'POST',headers:{'Content-Type':'application/json',...(context.token?{Authorization:`Bearer ${context.token}`}:{})},body:JSON.stringify({consent:true,visitorId:s.visitor,sessionId:s.session,source:s.source,device:device(),page:context.page,cartCount:context.cartCount,events:batch.map(x=>x.event)}),keepalive:true,signal:AbortSignal.timeout(10000)});
    // Never block shopping or repeatedly retry rejected / unavailable analytics requests.
    if(!response.ok&&import.meta.env.DEV)console.debug('ShoeStop analytics:',response.status);
  }catch{/* Analytics is best effort; never interrupt shopping. */}finally{sending=false;if(queue.length&&permitted())schedule();}
}
