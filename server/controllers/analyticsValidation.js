const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const id = v => Number.isSafeInteger(v) && v > 0 && v <= 2147483647;
const cartCount = v => Number.isInteger(v) && v >= 0 && v <= 10000;
const pages = new Set(['/','/shop','/checkout','/login','/signup','/dashboard']);
const sources = new Set(['Direct / unknown','WhatsApp','Facebook','Instagram','Google','TikTok','Other referral']);
const devices = new Set(['Mobile','Tablet','Desktop','Unknown']);
const types = new Set(['page_view','product_view','cart_add','checkout_start','order_placed','whatsapp_click','cart_state']);
function validate(body) {
  if (!body || body.consent !== true || !uuid(body.visitorId) || !uuid(body.sessionId) || !pages.has(body.page) || !sources.has(body.source) || !devices.has(body.device) || !cartCount(body.cartCount) || !Array.isArray(body.events) || body.events.length > 30) return null;
  const events = [];
  for (const e of body.events) {
    if (!e || !uuid(e.id) || !types.has(e.type)) return null;
    if (['product_view','cart_add','whatsapp_click'].includes(e.type) && !id(e.productId)) return null;
    if (e.type === 'order_placed' && (!id(e.orderId) || !uuid(e.orderKey) || (e.checkoutSeconds != null && (!Number.isInteger(e.checkoutSeconds)||e.checkoutSeconds<0||e.checkoutSeconds>1800)))) return null;
    if (e.type === 'cart_state' && !cartCount(e.cartCount)) return null;
    events.push({id:e.id,type:e.type,productId:['product_view','cart_add','whatsapp_click'].includes(e.type)?e.productId:null,orderId:e.type==='order_placed'?e.orderId:null,orderKey:e.type==='order_placed'?e.orderKey:null,cartCount:e.type==='cart_state'?e.cartCount:null,checkoutSeconds:e.type==='order_placed'?e.checkoutSeconds??null:null});
  }
  return {visitorId:body.visitorId,sessionId:body.sessionId,page:body.page,source:body.source,device:body.device,cartCount:body.cartCount,events};
}
const reportDays = v => [1,7,30,90].includes(Number(v)) ? Number(v) : 7;
module.exports = {validate,reportDays};
