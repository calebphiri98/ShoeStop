const db=require('../config/db');
const {reportDays}=require('./analyticsValidation');
const sources=new Set(['Direct / unknown','WhatsApp','Facebook','Instagram','Google','TikTok','Other referral']);
const devices=new Set(['Mobile','Tablet','Desktop','Unknown']);
const productTypes=new Set(['product_view','cart_add','whatsapp_click']);
const types=new Set(['page_view','checkout_start',...productTypes]);
function validateBasic(b){
  if(!b||!sources.has(b.source)||!devices.has(b.device)||!Array.isArray(b.events)||!b.events.length||b.events.length>30)return null;
  const events=[];
  for(const e of b.events){if(!e||!types.has(e.type))return null;const product_id=productTypes.has(e.type)?e.productId:0;if(!Number.isInteger(product_id)||product_id<0||product_id>2147483647||(productTypes.has(e.type)&&!product_id))return null;events.push({event_type:e.type,product_id});}
  return {source:b.source,device:b.device,events};
}
async function collectBasic(req,res){
  if(req.user?.role==='admin'||req.get('sec-gpc')==='1'||req.get('dnt')==='1'||/bot|crawler|spider|headless|preview/i.test(req.get('user-agent')||''))return res.status(204).end();
  const b=validateBasic(req.body);if(!b)return res.status(400).json({error:'Invalid aggregate event.'});
  try{
    await db.query(`INSERT INTO public.analytics_hourly_counts(bucket_hour,event_type,product_id,source,device,hits)
      SELECT date_trunc('hour',now(),'UTC'),x.event_type,x.product_id,$2,$3,count(*)
      FROM jsonb_to_recordset($1::jsonb) AS x(event_type text,product_id int)
      WHERE x.product_id=0 OR EXISTS(SELECT 1 FROM public.products p WHERE p.id=x.product_id)
      GROUP BY x.event_type,x.product_id
      ON CONFLICT(bucket_hour,event_type,product_id,source,device) DO UPDATE SET hits=analytics_hourly_counts.hits+EXCLUDED.hits`,[JSON.stringify(b.events),b.source,b.device]);
    return res.status(204).end();
  }catch(e){console.error('Aggregate analytics write failed:',e.code||e.message);return res.status(503).json({error:'Aggregate analytics unavailable.'});}
}
async function basicReport(req,res){
  const days=reportDays(req.query.days);
  const range=`((date_trunc('day',now() AT TIME ZONE 'Africa/Blantyre')-($1::int-1)*interval '1 day') AT TIME ZONE 'Africa/Blantyre')`;
  try{
    const q=async sql=>(await db.query(sql,[days])).rows;
    const base=`FROM public.analytics_hourly_counts WHERE bucket_hour>=${range}`;
    const [totals,traffic,sources,devices,hours,products]=await Promise.all([
      q(`SELECT event_type label,sum(hits)::bigint count ${base} GROUP BY 1`),
      q(`SELECT to_char(bucket_hour AT TIME ZONE 'Africa/Blantyre','YYYY-MM-DD') day,sum(hits)::bigint page_views ${base} AND event_type='page_view' GROUP BY 1 ORDER BY 1`),
      q(`SELECT source label,sum(hits)::bigint count ${base} AND event_type='page_view' GROUP BY 1 ORDER BY 2 DESC,1`),
      q(`SELECT device label,sum(hits)::bigint count ${base} AND event_type='page_view' GROUP BY 1 ORDER BY 2 DESC,1`),
      q(`SELECT extract(hour FROM bucket_hour AT TIME ZONE 'Africa/Blantyre')::int hour,sum(hits)::bigint count ${base} AND event_type='page_view' GROUP BY 1 ORDER BY 1`),
      q(`WITH a AS (SELECT product_id,coalesce(sum(hits) FILTER(WHERE event_type='product_view'),0)::bigint views,coalesce(sum(hits) FILTER(WHERE event_type='cart_add'),0)::bigint cart_adds,coalesce(sum(hits) FILTER(WHERE event_type='whatsapp_click'),0)::bigint enquiries ${base} AND product_id>0 GROUP BY 1) SELECT p.id,p.name,to_jsonb(p.images)->>0 image,a.views,a.cart_adds,a.enquiries FROM a JOIN public.products p ON p.id=a.product_id ORDER BY a.views DESC,p.id LIMIT 30`)
    ]);
    res.set('Cache-Control','no-store').json({days,totals,traffic,sources,devices,hours,products});
  }catch(e){console.error('Aggregate analytics report failed:',e.code,e.message);res.status(503).json({error:'Aggregate report unavailable. Check migration 005 and backend logs.'});}
}
module.exports={validateBasic,collectBasic,basicReport};
