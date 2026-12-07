const db = require('../config/db');
const {validate,reportDays} = require('./analyticsValidation');
const TZ = 'Africa/Blantyre';
const range = `((date_trunc('day', now() AT TIME ZONE '${TZ}') - ($1::int - 1) * interval '1 day') AT TIME ZONE '${TZ}')`;
// One short transaction per batch; no analytics dependency on order creation.
exports.collect = async (req,res) => {
  if (req.user?.role === 'admin' || req.get('sec-gpc') === '1' || req.get('dnt') === '1' || /bot|crawler|spider|headless|preview/i.test(req.get('user-agent') || '')) return res.status(204).end();
  const b = validate(req.body);
  if (!b) return res.status(400).json({error:'Invalid analytics event.'});
  try {
    await db.transaction(async c => {
      await c.query(`INSERT INTO analytics_visitors(id) VALUES ($1) ON CONFLICT(id) DO UPDATE SET last_seen=now()`,[b.visitorId]);
      const s = await c.query(`INSERT INTO analytics_sessions(id,visitor_id,source,device,page,cart_count) VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT(id) DO UPDATE SET last_seen=now(),page=EXCLUDED.page,cart_count=EXCLUDED.cart_count
        WHERE analytics_sessions.visitor_id=EXCLUDED.visitor_id RETURNING id`,[b.sessionId,b.visitorId,b.source,b.device,b.page,b.cartCount]);
      if (!s.rowCount) throw Object.assign(new Error('Session mismatch'),{status:409});
      const normal = b.events.filter(e=>e.type!=='order_placed');
      if (normal.length) await c.query(`INSERT INTO analytics_events(id,session_id,event_type,product_id,cart_count)
        SELECT x.id,$1,x.type,x."productId",x."cartCount" FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,type text,"productId" int,"cartCount" int)
        WHERE x."productId" IS NULL OR EXISTS (SELECT 1 FROM products p WHERE p.id=x."productId") ON CONFLICT DO NOTHING`,[b.sessionId,JSON.stringify(normal)]);
      // An order conversion must reference a recent order owned by the authenticated customer.
      if (req.user) for (const e of b.events.filter(e=>e.type==='order_placed')) await c.query(`INSERT INTO analytics_events(id,session_id,event_type,order_key,checkout_seconds)
        SELECT $1,$2,'order_placed',o.checkout_key,$6 FROM orders o WHERE o.id=$3 AND o.checkout_key=$4 AND o.user_id=$5 AND o.created_at >= now()-interval '1 day' ON CONFLICT DO NOTHING`,[e.id,b.sessionId,e.orderId,e.orderKey,req.user.id,e.checkoutSeconds]);
    });
    res.status(204).end();
  } catch(e) { if(e.status===409) return res.status(409).json({error:'Analytics session mismatch.'}); console.error('Analytics write failed:',e.code||e.message); res.status(503).json({error:'Analytics unavailable.'}); }
};
exports.report = async (req,res) => {
  const days=reportDays(req.query.days);
  try {
    const names=['summary','traffic','sources','devices','products','funnel','hours','active','abandoned','sales','checkout'];
    const failures=[];
    let queryIndex=0;
    const q = async sql => {
      const section=names[queryIndex++];
      try{return (await db.query(sql,[days])).rows;}
      catch(e){console.error(`Analytics report section ${section} failed:`,e.code,e.message);failures.push(section);return [];}
    };
    // Period uses Malawi calendar days. Session counts use overlap, not only session start.
    const [summary,traffic,sources,devices,products,funnel,hours,live,abandoned,sales,checkout] = await Promise.all([
      q(`SELECT count(DISTINCT s.visitor_id)::int visitors,count(*)::int sessions,count(DISTINCT s.visitor_id) FILTER(WHERE v.first_seen < ${range})::int "returning" FROM analytics_sessions s JOIN analytics_visitors v ON v.id=s.visitor_id WHERE s.last_seen >= ${range}`),
      q(`WITH dates AS (SELECT (now() AT TIME ZONE '${TZ}')::date - n AS day FROM generate_series(0,$1::int-1) AS g(n)), visits AS (SELECT (e.occurred_at AT TIME ZONE '${TZ}')::date day,count(DISTINCT s.visitor_id)::int visitors,count(*) FILTER (WHERE e.event_type='page_view')::int page_views FROM analytics_events e JOIN analytics_sessions s ON s.id=e.session_id WHERE e.occurred_at >= ${range} GROUP BY 1) SELECT to_char(d.day,'YYYY-MM-DD') day,coalesce(v.visitors,0) visitors,coalesce(v.page_views,0) page_views FROM dates d LEFT JOIN visits v USING(day) ORDER BY d.day`),
      q(`SELECT source label,count(*)::int count FROM analytics_sessions WHERE last_seen>=${range} GROUP BY 1 ORDER BY 2 DESC,1`),
      q(`SELECT device label,count(*)::int count FROM analytics_sessions WHERE last_seen>=${range} GROUP BY 1 ORDER BY 2 DESC,1`),
      q(`WITH activity AS (SELECT product_id,count(*) FILTER(WHERE event_type='product_view')::int views,count(*) FILTER(WHERE event_type='cart_add')::int cart_adds,count(*) FILTER(WHERE event_type='whatsapp_click')::int enquiries FROM analytics_events WHERE occurred_at>=${range} AND product_id IS NOT NULL GROUP BY 1), ordered AS (SELECT oi.product_id,sum(oi.quantity)::int units_ordered FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.created_at>=${range} AND lower(o.status::text) IS DISTINCT FROM 'cancelled' GROUP BY 1) SELECT p.id,p.name,to_jsonb(p.images)->>0 image,coalesce(a.views,0) views,coalesce(a.cart_adds,0) cart_adds,coalesce(a.enquiries,0) enquiries,coalesce(o.units_ordered,0) units_ordered FROM products p LEFT JOIN activity a ON a.product_id=p.id LEFT JOIN ordered o ON o.product_id=p.id WHERE a.product_id IS NOT NULL OR o.product_id IS NOT NULL ORDER BY views DESC,units_ordered DESC,p.id LIMIT 30`),
      q(`SELECT count(DISTINCT s.visitor_id) FILTER(WHERE e.event_type='product_view')::int viewed,count(DISTINCT s.visitor_id) FILTER(WHERE e.event_type='cart_add' OR (e.event_type='cart_state' AND e.cart_count>0))::int cart,count(DISTINCT s.visitor_id) FILTER(WHERE e.event_type='checkout_start')::int checkout,count(DISTINCT s.visitor_id) FILTER(WHERE e.event_type='order_placed')::int converted,count(*) FILTER(WHERE e.event_type='product_view')::int views,count(*) FILTER(WHERE e.event_type='page_view')::int page_views FROM analytics_events e JOIN analytics_sessions s ON s.id=e.session_id WHERE e.occurred_at>=${range}`),
      q(`SELECT extract(hour FROM e.occurred_at AT TIME ZONE '${TZ}')::int hour,count(*)::int count FROM analytics_events e WHERE e.occurred_at>=${range} AND e.event_type='page_view' GROUP BY 1 ORDER BY 1`),
      q(`SELECT count(DISTINCT visitor_id)::int count FROM analytics_sessions WHERE last_seen>=now()-interval '5 minutes' AND $1::int>0`),
      q(`SELECT count(*) FILTER(WHERE cart_count>0 AND last_seen<now()-interval '30 minutes')::int count,count(*) FILTER(WHERE cart_count>0 OR EXISTS(SELECT 1 FROM analytics_events e WHERE e.session_id=s.id AND (e.event_type IN ('cart_add','order_placed') OR (e.event_type='cart_state' AND e.cart_count>0))))::int cart_sessions FROM analytics_sessions s WHERE last_seen>=${range}`),
      q(`SELECT to_char(o.created_at AT TIME ZONE '${TZ}','YYYY-MM-DD') day,count(*)::int orders,count(*) FILTER(WHERE lower(status::text)='cancelled')::int cancelled,coalesce(sum(total_amount) FILTER(WHERE lower(status::text) IS DISTINCT FROM 'cancelled'),0) order_value,coalesce(sum(total_amount) FILTER(WHERE lower(status::text)='delivered'),0) delivered_value FROM orders o WHERE created_at>=${range} GROUP BY 1 ORDER BY 1`),
      q(`SELECT count(checkout_seconds)::int samples,round(avg(checkout_seconds))::int average_seconds,count(*) FILTER(WHERE checkout_seconds<=60)::int within_60 FROM analytics_events WHERE event_type='order_placed' AND occurred_at>=${range}`)
    ]);
    res.set('Cache-Control','no-store').json({days,summary:summary[0]??null,traffic,sources,devices,products,funnel:funnel[0]??null,hours,active:live[0]?.count??null,abandoned:abandoned[0]??null,sales,checkout:checkout[0]??null,failures});
  } catch(e) {console.error('Analytics report failed:',e.code,e.message);res.status(503).json({error:'Analytics report unavailable. Check the backend terminal for the exact SQL error.'});}
};
exports.live = async (req,res) => {
  try {
    const {rows} = await db.query(`SELECT right(s.visitor_id::text,8) visitor,s.device,s.source,s.page,s.last_seen,e.event_type,p.name product_name FROM analytics_sessions s LEFT JOIN LATERAL (SELECT event_type,product_id FROM analytics_events WHERE session_id=s.id AND event_type<>'cart_state' ORDER BY occurred_at DESC LIMIT 1) e ON true LEFT JOIN products p ON p.id=e.product_id WHERE s.last_seen>=now()-interval '5 minutes' ORDER BY s.last_seen DESC LIMIT 50`);
    const {rows:[count]} = await db.query(`SELECT count(DISTINCT visitor_id)::int active FROM analytics_sessions WHERE last_seen>=now()-interval '5 minutes'`);
    res.set('Cache-Control','no-store').json({active:count.active,sessions:rows});
  } catch(e) {console.error('Analytics live failed:',e.code||e.message);res.status(503).json({error:'Live analytics unavailable.'});}
};
