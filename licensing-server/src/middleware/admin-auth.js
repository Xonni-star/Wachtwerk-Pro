'use strict';

const crypto = require('crypto');
const rateLimit = require('express-rate-limit');

const COOKIE = 'ls_admin_sid';

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function scryptVerify(password, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, N, r, p, salt, hash] = parts;
    const calc = crypto.scryptSync(password, salt, 64, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
      maxmem: 96 * 1024 * 1024
    });
    const expected = Buffer.from(hash, 'hex');
    return expected.length === calc.length && crypto.timingSafeEqual(expected, calc);
  } catch (_) {
    return false;
  }
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const index = part.indexOf('=');
    if (index > 0) {
      out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return out;
}

async function createAdminSession(pool, userId, config) {
  const sid = crypto.randomBytes(32).toString('hex');
  const csrf = crypto.randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + config.sessionHours * 3600 * 1000);
  await pool.query(
    `INSERT INTO license_admin_sessions (sid_hash,user_id,csrf_token,expires_at)
     VALUES ($1,$2,$3,$4)`,
    [sha256(sid), userId, csrf, expires]
  );
  return { sid, csrf, expires };
}

async function loadAdminSession(pool, req) {
  const sid = parseCookies(req)[COOKIE];
  if (!sid) return null;
  const { rows } = await pool.query(
    `SELECT s.sid_hash,s.user_id,s.csrf_token,s.expires_at,
            u.email,u.status
       FROM license_admin_sessions s
       JOIN license_admin_users u ON u.id=s.user_id
      WHERE s.sid_hash=$1 AND s.expires_at>now()`,
    [sha256(sid)]
  );
  if (!rows.length || rows[0].status !== 'aktiv') return null;
  return rows[0];
}

function requireAdmin(pool) {
  return async (req, res, next) => {
    try {
      await pool.query('DELETE FROM license_admin_sessions WHERE expires_at < now()');
      const session = await loadAdminSession(pool, req);
      if (!session) return res.status(401).json({ error: 'Nicht angemeldet' });
      req.admin = session;
      next();
    } catch (error) {
      next(error);
    }
  };
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Zu viele Anmeldeversuche. Bitte spaeter erneut versuchen.' }
});

module.exports = {
  COOKIE,
  sha256,
  scryptVerify,
  parseCookies,
  createAdminSession,
  loadAdminSession,
  requireAdmin,
  loginLimiter
};
