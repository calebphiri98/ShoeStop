import {useEffect,useState,useRef} from 'react';
import {useLocation} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import {useCart} from '../context/CartContext';
import {getConsent,setConsent,privacySignal,setTrackingContext,trackPage,trackCart,trackCheckout,flush} from './tracking';
import {basicEnabled,setBasicEnabled,flushBasic} from './basicTracking';
import './analytics.css';
export default function AnalyticsTracker(){
  const {pathname}=useLocation(),{user,loading}=useAuth(),{cart}=useCart();
  const [prefs,setPrefs]=useState(()=>({detailed:getConsent(),basic:basicEnabled()})),[settings,setSettings]=useState(false);
  const trackingPage = /^\/(?:product\/[^/]+|shop\/(?:men|women|unisex))\/?$/.test(pathname) ? '/shop' : pathname;
  const count=Math.min(10000,cart.reduce((sum,item)=>sum+item.quantity,0));
  const lastPage=useRef(null),lastCart=useRef(null);
  useEffect(()=>{setTrackingContext({page:trackingPage,role:user?.role||null,token:user?.token||null,cartCount:count});},[trackingPage,user?.role,user?.token,count]);
  useEffect(()=>{const change=()=>setPrefs({detailed:getConsent(),basic:basicEnabled()});window.addEventListener('shoestop:analytics-consent',change);window.addEventListener('storage',change);return()=>{window.removeEventListener('shoestop:analytics-consent',change);window.removeEventListener('storage',change);};},[]);
  const store=!loading&&user?.role!=='admin'&&!pathname.startsWith('/admin');
  const detailed=store&&prefs.detailed==='yes'&&!privacySignal();
  const active=store&&(prefs.basic||detailed);
  useEffect(()=>{if(!active){lastPage.current=null;lastCart.current=null;return;}if(lastPage.current!==pathname){lastPage.current=pathname;trackPage();}if(lastCart.current!==count){lastCart.current=count;trackCart(count);}if(pathname==='/checkout'&&count>0)trackCheckout();},[active,pathname,count]);
  useEffect(()=>{if(detailed&&document.visibilityState==='visible')void flush(true);},[detailed]);
  useEffect(()=>{if(!active)return;const interval=setInterval(()=>{if(detailed&&document.visibilityState==='visible')void flush(true);},60000);const onVisibility=()=>{if(document.visibilityState==='hidden'){void flushBasic();void flush();}else if(detailed)void flush(true);};const onHide=()=>{void flushBasic();void flush();};window.addEventListener('pagehide',onHide);document.addEventListener('visibilitychange',onVisibility);return()=>{clearInterval(interval);window.removeEventListener('pagehide',onHide);document.removeEventListener('visibilitychange',onVisibility);};},[active,detailed]);
  if(!store)return null;
  return <footer className="ss-analytics-footer"><div className="ss-analytics-footer-inner"><span>ShoeStop &amp; More</span><button type="button" aria-expanded={settings} onClick={()=>setSettings(v=>!v)}>Privacy preferences</button></div>
    {settings&&<section className="ss-analytics-privacy" aria-label="Website analytics preferences"><div className="ss-analytics-choice"><div><strong>Website analytics</strong><p>Basic statistics count page views, product interactions, checkout starts, device categories and referral categories without persistent browser identifiers. Optional detailed analytics uses random browser and session identifiers for returning visits, live activity and shopping journeys. No passwords, contact details or precise locations are collected in analytics.</p><p>You can change either preference at any time. Shopping does not depend on analytics. Your previous detailed tracking choice is respected.</p>{privacySignal()&&<p>Your browser privacy signal disables both types of analytics.</p>}<div className="ss-analytics-options"><label><input type="checkbox" checked={prefs.basic} disabled={privacySignal()} onChange={e=>setBasicEnabled(e.target.checked)}/> Basic aggregate analytics</label><label><input type="checkbox" checked={detailed} disabled={privacySignal()} onChange={e=>setConsent(e.target.checked?'yes':'no')}/> Optional detailed analytics</label></div></div><button type="button" onClick={()=>setSettings(false)}>Close</button></div></section>}
  </footer>;
}
