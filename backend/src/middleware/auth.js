const jwt = require('jsonwebtoken');
const config = require('../config/env');

// Roles: Admin (manage users, everything), CA (reconcile + export + review),
// Trader (upload own invoices, view own reconciliation).
const ROLES = ['Admin', 'CA', 'Trader'];

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    const err = new Error('Login required. Send Authorization: Bearer <token>.');
    err.status = 401;
    return next(err);
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    const err = new Error('Invalid or expired token. Please log in again.');
    err.status = 401;
    return next(err);
  }
}

function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) {
      const err = new Error('Login required.');
      err.status = 401;
      return next(err);
    }
    if (!allowed.includes(req.user.role)) {
      const err = new Error(`This action needs role: ${allowed.join(' or ')}. Your role is ${req.user.role}.`);
      err.status = 403;
      return next(err);
    }
    return next();
  };
}

module.exports = { authRequired, requireRole, ROLES };
