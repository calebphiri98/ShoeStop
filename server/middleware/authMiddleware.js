const { verify, validRole } = require('./sessionTokens');
const db = require('../config/db');
async function authenticate(req, res, next) {
  res.set('Cache-Control', 'no-store');
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  if (!match || match[1].length > 4096) return res.status(401).json({ error: 'Please sign in.' });
  let decoded;
  try { decoded = verify(match[1]); }
  catch { return res.status(401).json({ error: 'Your session has expired or is invalid. Please sign in again.' }); }
  try {
    const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [decoded.id]);
    const user = rows[0];
    // Do not allow a token from a previous role to gain or retain privileges.
    if (!user || !validRole(user.role) || user.role !== decoded.role) return res.status(401).json({ error: 'Your session is no longer valid. Please sign in again.' });
    req.user = user;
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
