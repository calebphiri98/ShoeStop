// Integration tests exercise actual Express routes/JWT/bcrypt with an isolated mock DB.
// They deliberately never read .env, connect to Neon, or modify real data.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { randomUUID } = require('crypto');
process.env.JWT_SECRET = 'test-only-random-secret-not-used-in-production';
const users = new Map();
const orders = new Map();
const writes = [];
const product = { id: 8, price:'33000.00',stock_quantity:12 };
let itemRows = [], nextOrder = 1;
const clean = sql => sql.replace(/\s+/g,' ').trim();
async function query(raw, params = []) {
  const sql = clean(raw); writes.push({sql,params});
  const out = rows => ({rows,rowCount:rows.length});
  if (sql.startsWith('SELECT pg_advisory_xact_lock')) return out([]);
  if (sql.startsWith('SELECT id, name, email, role FROM users')) { const u=users.get(params[0]); if (!u) return out([]); const {password_hash,...safe}=u;return out([safe]); }
  if (sql.startsWith('SELECT id FROM users WHERE lower(email)')) return out([...users.values()].filter(u=>u.email.toLowerCase()===params[0]));
  if (sql.startsWith('SELECT id,name,email,role,password_hash FROM users')) return out([...users.values()].filter(u=>u.email.toLowerCase()===params[0]));
  if (sql.startsWith('INSERT INTO users')) { const id=users.size+1;const u={id,name:params[0],email:params[1],password_hash:params[2],role:params[3]};users.set(id,u);const {password_hash,...safe}=u;return out([safe]); }
  if (sql.startsWith('SELECT id,name,email,role,created_at FROM users')) return out([...users.values()].map(({password_hash,...u})=>u));
  if (sql.startsWith('SELECT id,created_at,total_amount,status FROM orders')) return out([...orders.values()].filter(o=>o.user_id===params[0] && o.checkout_key===params[1]));
  if (sql.startsWith('SELECT id,price,stock_quantity FROM products')) return out(params[0].includes(product.id)?[product]:[]);
  if (sql.startsWith('INSERT INTO orders')) { const o={id:nextOrder++,user_id:params[0],total_amount:params[1],status:'pending',shipping_address:params[2],whatsapp_number:params[3],checkout_key:params[4],created_at:new Date().toISOString()};orders.set(o.id,o);return out([o]); }
  if (sql.startsWith('INSERT INTO order_items')) { itemRows.push(params);return out([]); }
  if (sql.startsWith('SELECT o.id,o.user_id')) return out([...orders.values()].filter(o=>!sql.includes('WHERE o.user_id=$1')||o.user_id===params[0]));
  if (sql.startsWith('SELECT * FROM orders WHERE id=$1 FOR UPDATE')) return out(orders.has(params[0])?[orders.get(params[0])]:[]);
  if (sql.startsWith("UPDATE orders SET status='cancelled'")) { const o=orders.get(params[0]);o.status='cancelled';return out([o]); }
  if (sql.startsWith('UPDATE orders SET status=$1')) {const o=orders.get(params[1]);if (!o) return out([]);o.status=params[0];return out([o]);}
  throw new Error('Unexpected mock query: '+sql);
}
const dbPath = require.resolve('../config/db');
require.cache[dbPath] = { id:dbPath,filename:dbPath,loaded:true,exports:{query,transaction:fn=>fn({query})} };
const app=express();app.use(express.json());
app.use('/api/users',require('../routes/userRoutes'));app.use('/api/orders',require('../routes/orderRoutes'));app.use('/api/products',require('../routes/productRoutes'));
app.use((err,req,res,next)=>res.status(500).json({error:'Test server error'}));
let server,base;
const token = (id,role='customer')=>jwt.sign({id,role},process.env.JWT_SECRET,{algorithm:'HS256'});
const request=async(path,{method='GET',auth,body}={})=>{const res=await fetch(base+path,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:res.status,data:await res.json()};};
const validBody=()=>({shippingAddress:'Area 47, Lilongwe',whatsappNumber:'+265991234567',checkoutKey:randomUUID(),cartItems:[{id:8,quantity:2,price:1}],userId:2,totalAmount:1});
before(async()=>{ const hash=await bcrypt.hash('password123',4); for (const [id,role] of [[1,'customer'],[2,'customer'],[3,'admin']])users.set(id,{id,role,name:`User ${id}`,email:`user${id}@example.com`,password_hash:hash});server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}`; });
after(()=>new Promise(r=>server.close(r)));
test('public registration cannot grant admin access',async()=>{const r=await request('/api/users/register',{method:'POST',body:{name:'Test User',email:'fake@example.com',password:'password123',role:'admin'}});assert.equal(r.status,403);});
test('invalid registration inputs rejected',async()=>{assert.equal((await request('/api/users/register',{method:'POST',body:{name:'x',email:'bad',password:'1'}})).status,400);});
test('customer registration issues a customer session; duplicates are rejected case-insensitively',async()=>{const body={name:'New User',email:'New@Example.com',password:'password123'};const r=await request('/api/users/register',{method:'POST',body});assert.equal(r.status,201);assert.equal(r.data.user.role,'customer');assert.equal(r.data.user.email,'new@example.com');assert.equal(jwt.verify(r.data.token,process.env.JWT_SECRET).id,r.data.user.id);assert.ok(!r.data.user.password_hash);assert.equal((await request('/api/users/register',{method:'POST',body})).status,409);});
test('login requires correct password and accepts normalized email',async()=>{assert.equal((await request('/api/users/login',{method:'POST',body:{email:' USER1@EXAMPLE.COM ',password:'wrong'}})).status,401);const r=await request('/api/users/login',{method:'POST',body:{email:' USER1@EXAMPLE.COM ',password:'password123'}});assert.equal(r.status,200);assert.equal(r.data.user.id,1);});
test('unauthenticated and invalid JWT requests are denied',async()=>{assert.equal((await request('/api/orders')).status,401);assert.equal((await request('/api/orders',{auth:'fake-token'})).status,401);});
test('database role overrides a stale or forged role claim',async()=>{assert.equal((await request('/api/users',{auth:token(1,'admin')})).status,403);assert.equal((await request('/api/products',{auth:token(1,'admin'),method:'POST',body:{name:'bad',price:1}})).status,403);assert.equal((await request('/api/users',{auth:token(3)})).status,200);});
test('admin-only account provisioning remains available',async()=>{const body={name:'Staff User',email:'staff@example.com',password:'password123',role:'admin'};assert.equal((await request('/api/users/provision',{method:'POST',auth:token(1),body})).status,403);const r=await request('/api/users/provision',{method:'POST',auth:token(3,'admin'),body});assert.equal(r.status,201);assert.equal(r.data.user.role,'admin');assert.ok(!r.data.token);});
test('checkout ignores supplied user identity and price, records timestamp and computes delivery',async()=>{const r=await request('/api/orders',{method:'POST',auth:token(1),body:validBody()});assert.equal(r.status,201);assert.equal(r.data.orderId,1);assert.equal(r.data.total_amount,'68500.00');assert.ok(!Number.isNaN(Date.parse(r.data.created_at)));assert.equal(orders.get(1).user_id,1);assert.equal(itemRows[0][3],'33000.00');});
test('retrying the same checkout key does not insert duplicate orders',async()=>{const body=validBody();const a=await request('/api/orders',{method:'POST',auth:token(1),body});const b=await request('/api/orders',{method:'POST',auth:token(1),body});assert.equal(a.status,201);assert.equal(b.status,200);assert.equal(a.data.orderId,b.data.orderId);assert.equal(orders.size,2);});
test('checkout rejects unknown products, invalid quantity and stock excess',async()=>{for(const cartItems of [[{id:99,quantity:1}],[{id:8,quantity:-1}],[{id:8,quantity:13}]]){const r=await request('/api/orders',{method:'POST',auth:token(1),body:{...validBody(),cartItems}});assert.ok([400,409].includes(r.status));}assert.equal(orders.size,2);});
test('customer reads only own orders; admin sees all',async()=>{assert.equal((await request('/api/orders',{auth:token(2)})).data.length,0);assert.equal((await request('/api/orders',{auth:token(1)})).data.length,2);assert.equal((await request('/api/orders',{auth:token(3,'admin')})).data.length,2);});
test('customer cannot edit, cancel or change another customer order status',async()=>{assert.equal((await request('/api/orders/1',{method:'PUT',auth:token(2),body:{shippingAddress:'New address'}})).status,404);assert.equal((await request('/api/orders/1',{method:'DELETE',auth:token(2)})).status,404);assert.equal((await request('/api/orders/1/status',{method:'PATCH',auth:token(1),body:{status:'delivered'}})).status,403);});
test('administrator changes status and customers cannot edit shipped orders',async()=>{assert.equal((await request('/api/orders/1/status',{method:'PATCH',auth:token(3,'admin'),body:{status:'shipped'}})).status,200);assert.equal((await request('/api/orders/1',{method:'PUT',auth:token(1),body:{shippingAddress:'New address'}})).status,409);});
test('customer cancellation retains history and only works on pending orders',async()=>{assert.equal((await request('/api/orders/2',{method:'DELETE',auth:token(1)})).status,200);assert.equal(orders.get(2).status,'cancelled');assert.equal(orders.size,2);assert.equal((await request('/api/orders/1',{method:'DELETE',auth:token(1)})).status,409);});
