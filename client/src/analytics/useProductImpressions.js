import {useEffect,useState} from 'react';
import {trackProductView,getConsent,privacySignal} from './tracking';
import {basicEnabled} from './basicTracking';
export default function useProductImpressions(ref,products){
  const [enabled,setEnabled]=useState(()=>!privacySignal()&&(basicEnabled()||getConsent()==='yes'));
  useEffect(()=>{const change=()=>setEnabled(!privacySignal()&&(basicEnabled()||getConsent()==='yes'));window.addEventListener('shoestop:analytics-consent',change);window.addEventListener('storage',change);return()=>{window.removeEventListener('shoestop:analytics-consent',change);window.removeEventListener('storage',change);};},[]);
  useEffect(()=>{if(!enabled||!ref.current||!('IntersectionObserver' in window))return;const timers=new Map();const observer=new IntersectionObserver(entries=>{for(const e of entries){const el=e.target;if(e.isIntersecting&&e.intersectionRatio>=0.5){if(!timers.has(el))timers.set(el,setTimeout(()=>{timers.delete(el);if(document.visibilityState==='visible')trackProductView(Number(el.dataset.analyticsProduct));},700));}else{clearTimeout(timers.get(el));timers.delete(el);}}},{threshold:0.5});ref.current.querySelectorAll('[data-analytics-product]').forEach(el=>observer.observe(el));return()=>{observer.disconnect();timers.forEach(clearTimeout);};},[ref,products,enabled]);
}
