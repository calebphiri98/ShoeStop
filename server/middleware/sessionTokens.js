const jwt = require('jsonwebtoken');
const ISSUER = 'shoestop-api';
const AUDIENCE = 'shoestop-web';
const seconds = Object.freeze({ admin: 3600, customer: 86400 });
function validRole(role) { return role === 'admin' || role === 'customer'; }
function issue(user) {
  if (!validRole(user.role)) throw new Error('Unsupported account role');
  return { user, token: jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE, expiresIn: seconds[user.role]
  }) };
}
function verify(token) {
  const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
  const now = Math.floor(Date.now() / 1000);
  if (!claims || !validRole(claims.role) || !Number.isSafeInteger(claims.id) || claims.id < 1 ||
      !Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp) || claims.iat > now + 5 ||
      claims.exp <= claims.iat || claims.exp - claims.iat > seconds[claims.role]) throw new Error('Invalid session claims');
  return claims;
}
module.exports = { issue, verify, validRole };
