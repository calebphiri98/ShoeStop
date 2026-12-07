import API_URL from '../config/api';
import {classifySource} from './source';
const KEY='shoestop.analytics.basic.v1';
const pages=new Set(['/','/shop','/checkout','/login','/signup','/dashboard']);
let preference=null, context={page:'/',role:null,token:null}, queue=[], timer=null,sending=false,seen=new Set(),checkout=false;
const source=typeof window==='undefined'?'Direct / unknown':classifySource(new URLSearchParams(window.location.search).get('utm_source'),document.referrer,window.location.origin);
export const privacySignal=()=>navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true;
export function basicEnabled(){let stored;try{stored=localStorage.getItem(KEY);}catch{}return (stored??preference)!=='no'&&!privacySignal();}
function eligible(){return basicEnabled()&&context.role!=='admin'&&pages.has(context.page);}
function clear(){queue=[];clearTimeout(timer);timer=null;seen.clear();checkout=false;}
export function setBasicEnabled(value){preference=value?'yes':'no';try{localStorage.setItem(KEY,preference);}catch{}if(!value)clear();window.dispatchEvent(new Event('shoestop:analytics-consent'));}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){preference=null;if(!basicEnabled())clear();window.dispatchEvent(new Event('shoestop:analytics-consent'));}});
export function setBasicContext(next){if(next.page!==context.page){seen.clear();checkout=false;}context=next;if(!eligible())clear();}
function device(){const ua=navigator.userAgent||'';return /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'Tablet':/Mobi|iPhone|iPod|Android/i.test(ua)?'Mobile':ua?'Desktop':'Unknown';}
function schedule(){if(!timer)timer=setTimeout(()=>{timer=null;void flushBasic();},1000);}
export function basicEvent(type,productId){if(!eligible())return;if(type==='product_view'){if(seen.has(productId))return;seen.add(productId);}if(type==='checkout_start'){if(checkout)return;checkout=true;}queue.push(productId===undefined?{type}:{type,productId});if(queue.length>150)queue.shift();schedule();}
export function resetBasicCheckout(){checkout=false;}
export async function flushBasic(){if(!eligible()||sending||!queue.length)return;const events=queue.splice(0,30);sending=true;try{await fetch(`${API_URL}/api/analytics/aggregate`,{method:'POST',headers:{'Content-Type':'application/json',...(context.token?{Authorization:`Bearer ${context.token}`}:{})},credentials:'omit',body:JSON.stringify({source,device:device(),events}),keepalive:true,signal:AbortSignal.timeout(10000)});}catch{/* best effort: no retry or persistent identifier */}finally{sending=false;if(queue.length&&eligible())schedule();}}
