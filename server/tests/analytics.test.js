const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {validate,reportDays}=require('../controllers/analyticsValidation');
const payload=()=>({consent:true,visitorId:randomUUID(),sessionId:randomUUID(),page:'/shop',source:'Direct / unknown',device:'Mobile',cartCount:2,events:[{id:randomUUID(),type:'product_view',productId:1}]});
test('valid event is allowlisted; private fields are discarded',()=>{const p=payload();p.email='private';p.events[0].phone='private';const safe=validate(p);assert.ok(safe);assert.equal(safe.email,undefined);assert.equal(safe.events[0].phone,undefined);});
test('missing consent, invalid identifiers, admin paths and unbounded batches rejected',()=>{for(const changes of [{consent:false},{visitorId:'bad'},{page:'/admin'},{cartCount:-1},{source:'private URL'},{events:Array(31).fill(payload().events[0])}])assert.equal(validate({...payload(),...changes}),null);});
test('product and checkout event validation',()=>{for(const event of [{type:'product_view',productId:-1},{type:'password'},{type:'order_placed',orderId:1,orderKey:'bad'},{type:'order_placed',orderId:1,orderKey:randomUUID(),checkoutSeconds:1801}])assert.equal(validate({...payload(),events:[{id:randomUUID(),...event}]}),null);assert.ok(validate({...payload(),events:[{id:randomUUID(),type:'order_placed',orderId:1,orderKey:randomUUID(),checkoutSeconds:45}]}));});
test('report period is limited to supported values',()=>{assert.equal(reportDays('90'),90);assert.equal(reportDays('9999'),7);assert.equal(reportDays('7; DROP TABLE'),7);});
const calls=[];let mismatch=false;
const dbPath=require.resolve('../config/db');
require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:{transaction:fn=>fn({query:async(sql,args)=>{calls.push({sql,args});return{rowCount:mismatch&&sql.includes('INSERT INTO analytics_sessions')?0:1,rows:[]};}})}};
const {collect}=require('../controllers/analyticsController');
function response(){return{code:200,status(n){this.code=n;return this;},end(){return this;},json(v){this.body=v;return this;}};}
const req=(body,user,ua='Mozilla')=>({body,user,get:name=>name==='user-agent'?ua:null});
test('admin and obvious bot visits are excluded without database writes',async()=>{calls.length=0;for(const r of [req(payload(),{role:'admin'}),req(payload(),null,'Googlebot')]){const res=response();await collect(r,res);assert.equal(res.code,204);}assert.equal(calls.length,0);});
test('anonymous visitors may submit validated events but not order conversions',async()=>{calls.length=0;const p=payload();p.events.push({id:randomUUID(),type:'order_placed',orderId:1,orderKey:randomUUID()});const res=response();await collect(req(p),res);assert.equal(res.code,204);assert.equal(calls.length,3);assert.ok(!calls.some(c=>c.sql.includes("'order_placed',o.checkout_key")));});
test('conversion query validates real order ownership and checkout key; deduplicates',async()=>{calls.length=0;const p=payload();const key=randomUUID();p.events.push({id:randomUUID(),type:'order_placed',orderId:7,orderKey:key,checkoutSeconds:58});const res=response();await collect(req(p,{id:3,role:'customer'}),res);assert.equal(res.code,204);const conversion=calls.find(c=>c.sql.includes("'order_placed',o.checkout_key"));assert.match(conversion.sql,/o.user_id=\$5/);assert.match(conversion.sql,/ON CONFLICT DO NOTHING/);assert.deepEqual(conversion.args.slice(2),[7,key,3,58]);});
test('session belonging to another visitor cannot be reused',async()=>{calls.length=0;mismatch=true;try{const res=response();await collect(req(payload()),res);assert.equal(res.code,409);assert.equal(calls.length,2);}finally{mismatch=false;}});
