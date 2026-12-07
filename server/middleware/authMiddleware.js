const jwt = require('jsonwebtoken');
const db = require('../config/db');

async function authenticate(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  if (!match) return res.status(401).json({ error: 'Please sign in.' });
  let decoded;
  try {
    decoded = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!Number.isSafeInteger(decoded.id) || decoded.id < 1) throw new Error('Invalid token');
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  try {
    const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [decoded.id]);
    if (!rows[0]) return res.status(401).json({ error: 'Account no longer exists.' });
    req.user = rows[0];
    next();
  } catch (error) { next(error); }
}
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  next();
}
exports.authenticate = authenticate;
exports.requireAdmin = requireAdmin;
exports.protectAdmin = [authenticate, requireAdmin];
