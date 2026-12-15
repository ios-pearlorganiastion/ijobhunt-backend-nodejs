const PersonalAccessToken = require('../models/PersonalAccessToken');

function extractToken(req) {
  if (req.body && req.body.token) return String(req.body.token);
  if (req.query && req.query.token) return String(req.query.token);
  const authHeader = req.headers && req.headers.authorization;
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, '').trim();
  }
  return null;
}

async function resolveUserFromToken(token) {
  if (!token) return null;
  const tokenRecord = await PersonalAccessToken.findToken(token);
  if (!tokenRecord || !tokenRecord.tokenable_id) {
    return null;
  }
  return tokenRecord.tokenable_id;
}

function requireAdminSession(req, res, next) {
  if (req.session && req.session.adminId) {
    return next();
  }
  return res.redirect('/admin/login');
}

module.exports = {
  extractToken,
  resolveUserFromToken,
  requireAdminSession,
};
