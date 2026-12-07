// Bounded single-process protection. A distributed store is needed for multiple replicas.
const buckets = new Map();
const windowMs = 15 * 60 * 1000;
const maxBuckets = 30000;
let nextSweep = 0;
module.exports = function authThrottle(req, res, next) {
  const now = Date.now();
  if (now >= nextSweep) {
    for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
    nextSweep = now + 60000;
  }
  const network = req.ip || 'unknown';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
  // Shared between customer/admin login, preventing switching paths to reset the limit.
  const path = req.path.toLowerCase().replace(/\/+$/, '');
  const isLogin = path === '/login' || path === '/admin/login';
  const keys = [[`ip:${network}`, 30]];
  if (isLogin && email) keys.push([`pair:${network}:${email}`, 8], [`account:${email}`, 30]);
  if (path === '/provision') keys.push([`provision:${req.user?.id}`, 8]);
  if (buckets.size + keys.length > maxBuckets) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
  for (const [key, limit] of keys) {
    const bucket = buckets.get(key);
    if (bucket && bucket.until > now && bucket.count >= limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.until - now) / 1000))));
      return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    }
  }
  for (const [key] of keys) {
    const old = buckets.get(key);
    const bucket = old && old.until > now ? old : { count: 0, until: now + windowMs };
    bucket.count++; buckets.set(key, bucket);
  }
  next();
};
