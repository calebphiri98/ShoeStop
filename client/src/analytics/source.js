export function classifySource(utm,referrer,origin){
  const source=String(utm||'').trim().toLowerCase();
  const known={whatsapp:'WhatsApp',wa:'WhatsApp',facebook:'Facebook',fb:'Facebook',instagram:'Instagram',ig:'Instagram',google:'Google',tiktok:'TikTok'};
  if(known[source]&&Object.hasOwn(known,source))return known[source];
  try{const url=new URL(referrer);if(url.origin===origin)return 'Direct / unknown';const h=url.hostname.toLowerCase();const match=(domain)=>h===domain||h.endsWith('.'+domain);if(match('whatsapp.com')||match('wa.me'))return 'WhatsApp';if(match('facebook.com')||match('fb.com'))return 'Facebook';if(match('instagram.com'))return 'Instagram';if(match('google.com')||/^([a-z0-9-]+\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h))return 'Google';if(match('tiktok.com'))return 'TikTok';return 'Other referral';}catch{return 'Direct / unknown';}
}
