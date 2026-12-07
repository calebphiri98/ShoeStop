const router = require('express').Router();
const {authenticate,protectAdmin} = require('../middleware/authMiddleware');
const {collect,report,live} = require('../controllers/analyticsController');
const {collectBasic,basicReport} = require('../controllers/aggregateAnalytics');
// In-memory abuse guard: bounded map, 120 batches/minute per network, 1200 globally.
// Configure TRUST_PROXY_HOPS only to match your trusted reverse proxy.
let windowStart=Date.now(),total=0;const buckets=new Map();
function limit(req,res,next){
  if(Date.now()-windowStart>=60000){windowStart=Date.now();total=0;buckets.clear();}
  const key=req.ip||'unknown',count=buckets.get(key)||0;
  if(total>=1200||count>=120||(!buckets.has(key)&&buckets.size>=2000))return res.status(429).json({error:'Analytics rate limit.'});
  total++;buckets.set(key,count+1);next();
}
router.post('/events',limit,(req,res,next)=>req.get('authorization')?authenticate(req,res,next):next(),collect);
router.post('/aggregate',limit,(req,res,next)=>req.get('authorization')?authenticate(req,res,next):next(),collectBasic);
router.get('/aggregate-report',...protectAdmin,basicReport);
router.get('/report',...protectAdmin,report);
router.get('/live',...protectAdmin,live);
module.exports=router;
