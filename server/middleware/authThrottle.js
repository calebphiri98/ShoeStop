// Small single-instance safeguard. Use a shared rate-limit store for multi-instance production.
const buckets = new Map();
const windowMs = 15 * 60 * 1000;
module.exports = function authThrottle(req, res, next) {
  const now = Date.now();
  if (buckets.size > 10000) for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
  const key = req.ip;
  if (!buckets.has(key) && buckets.size >= 20000) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
  let bucket = buckets.get(key);
  if (!bucket || bucket.until <= now) { bucket = { count: 0, until: now + windowMs }; buckets.set(key, bucket); }
  if (++bucket.count > 30) { res.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000))); return res.status(429).json({ error: 'Too many sign-in or registration attempts. Try again later.' }); }
  next();
};
