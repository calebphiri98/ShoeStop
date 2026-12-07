const db = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const emailValid = (value) => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const passwordValid = (value) => typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72 && /\S/.test(value);
const normalizeEmail = (value) => typeof value === 'string' ? value.trim().toLowerCase() : '';
const issue = (user) => ({ user, token: jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '7d' }) });
async function register(req, res, role, adminProvision = false) {
  const { name, password } = req.body || {};
  const email = normalizeEmail(req.body?.email);
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 || !emailValid(email) || !passwordValid(password)) {
    return res.status(400).json({ error: 'Enter a valid name, email and password (at least 8 characters, maximum 72 UTF-8 bytes).' });
  }
  try {
    const hash = await bcrypt.hash(password, 12);
    const user = await db.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [email]);
      const exists = await client.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
      if (exists.rowCount) return null;
      const { rows } = await client.query('INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id,name,email,role', [name.trim(), email, hash, role]);
      return rows[0];
    });
    if (!user) return res.status(409).json({ error: 'An account with that email already exists.' });
    res.status(201).json(adminProvision ? { user } : issue(user));
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'An account with that email already exists.' });
    console.error('Registration failed:', error.code || error.message);
    res.status(500).json({ error: 'Registration is temporarily unavailable.' });
  }
}
exports.registerUser = (req, res) => {
  if (req.body?.role !== undefined && req.body.role !== 'customer') return res.status(403).json({ error: 'Public registration is for customer accounts only.' });
  return register(req, res, 'customer');
};
exports.provisionUser = (req, res) => {
  const role = req.body?.role || 'customer';
  if (!['customer', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid account role.' });
  return register(req, res, role, true);
};
exports.loginUser = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!emailValid(email) || typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) return res.status(401).json({ error: 'Invalid email or password.' });
  try {
    const { rows } = await db.query('SELECT id,name,email,role,password_hash FROM users WHERE lower(email) = $1 LIMIT 2', [email]);
    const record = rows.length === 1 ? rows[0] : null;
    // Compare a dummy hash on missing accounts to reduce timing differences.
    const valid = await bcrypt.compare(password, record?.password_hash || '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5Qm7zT6zd5jBKpoO06i4pH9hxyw0Y.q');
    if (!record || !valid || !['customer','admin'].includes(record.role)) return res.status(401).json({ error: 'Invalid email or password.' });
    const { password_hash, ...user } = record;
    res.json(issue(user));
  } catch (error) { console.error('Login failed:', error.code || error.message); res.status(500).json({ error: 'Sign-in is temporarily unavailable.' }); }
};
exports.me = (req, res) => res.json({ user: req.user });
exports.listUsers = async (req, res, next) => {
  try { const { rows } = await db.query('SELECT id,name,email,role,created_at FROM users ORDER BY id DESC'); res.json(rows); } catch (e) { next(e); }
};
exports.deleteUser = async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1 || id === req.user.id) return res.status(400).json({ error: 'Invalid account or cannot delete your own account.' });
  try {
    const result = await db.query("DELETE FROM users WHERE id=$1 AND role='customer' AND NOT EXISTS (SELECT 1 FROM orders WHERE user_id=$1) RETURNING id", [id]);
    if (!result.rowCount) return res.status(409).json({ error: 'Only customer accounts without orders can be deleted.' });
    res.json({ message: 'Account deleted.' });
  } catch (e) { next(e); }
};
