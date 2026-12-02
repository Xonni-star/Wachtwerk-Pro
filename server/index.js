'use strict';

const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { readState, filterStateForUser, applyStatePatch, stripSecrets, scopeFor } = require('./state');
const { sendMatrices, sendTestMail, smtpConfig } = require('./mail');
const { getServerSettings, saveServerSettings } = require('./settings');
const QRCode = require('qrcode');

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SESSION_COOKIE = 'ww_sid';
const SESSION_HOURS = Number(process.env.SESSION_HOURS || 8);
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000
});

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: null
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: '512kb' }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Zu viele Login-Versuche. Bitte später erneut versuchen.' }
});

function scryptHash(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }).toString('hex');
  return `scrypt$32768$8$1$${salt}$${hash}`;
}

function scryptVerify(password, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, N, r, p, salt, hash] = parts;
    const calc = crypto.scryptSync(password, salt, 64, { N: Number(N), r: Number(r), p: Number(p), maxmem: 96 * 1024 * 1024 });
    const expected = Buffer.from(hash, 'hex');
    return expected.length === calc.length && crypto.timingSafeEqual(expected, calc);
  } catch (_) {
    return false;
  }
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function generateTotpSecret(bytes = 20) {
  const buf = crypto.randomBytes(bytes);
  let bits = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}
function base32Decode(s) {
  let bits = '';
  for (const ch of String(s).toUpperCase().replace(/=+$/, '')) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totpCode(secret, timeMs = Date.now(), step = 30) {
  const counter = Math.floor(timeMs / 1000 / step);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0');
  return code;
}
function verifyTotp(secret, code) {
  const clean = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const now = Date.now();
  for (const delta of [-1, 0, 1]) {
    if (crypto.timingSafeEqual(Buffer.from(totpCode(secret, now + delta * 30000)), Buffer.from(clean))) return true;
  }
  return false;
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

async function createSession(userId, totpOk = false) {
  const sid = crypto.randomBytes(32).toString('hex');
  const csrf = crypto.randomBytes(24).toString('hex');
  const expires = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  await pool.query(
    'INSERT INTO sessions (sid_hash, user_id, csrf_token, totp_ok, expires_at) VALUES ($1,$2,$3,$4,$5)',
    [sha256(sid), userId, csrf, totpOk, expires]
  );
  return { sid, csrf, expires };
}

async function loadSession(req) {
  const sid = parseCookies(req)[SESSION_COOKIE];
  if (!sid) return null;
  const { rows } = await pool.query(
    `SELECT s.sid_hash, s.user_id, s.csrf_token, s.totp_ok, s.expires_at,
            u.email, u.name, u.role, u.status, u.totp_enabled, u.employee_id, u.site_ids
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.sid_hash = $1 AND s.expires_at > now()`,
    [sha256(sid)]
  );
  if (!rows.length) return null;
  const row = rows[0];
  if (row.status !== 'Aktiv') return null;
  return row;
}

function requireSession(totpRequired = true) {
  return async (req, res, next) => {
    try {
      const session = await loadSession(req);
      if (!session) return res.status(401).json({ error: 'Nicht angemeldet' });
      if (totpRequired && !session.totp_ok) return res.status(403).json({ error: 'TOTP erforderlich', totpRequired: true });
      req.session = session;
      next();
    } catch (err) {
      next(err);
    }
  };
}

function requireCsrf(req, res, next) {
  const token = req.get('x-csrf-token') || '';
  if (!req.session || token !== req.session.csrf_token) {
    return res.status(403).json({ error: 'CSRF-Token ungültig' });
  }
  next();
}

function requireSameOrigin(req, res, next) {
  (async () => {
    const origin = req.get('origin');
    if (!origin) return next();
    try {
      if (new URL(origin).host === req.get('host')) return next();
    } catch (_) { /* ungültiger Origin */ }
    const allowed = [process.env.PUBLIC_ORIGIN].filter(Boolean).map(v => String(v).replace(/\/$/, ''));
    try {
      const settings = await getServerSettings(pool, false);
      if (settings.publicUrl) allowed.push(String(settings.publicUrl).replace(/\/$/, ''));
    } catch (_) { /* Einstellungen optional */ }
    if (allowed.length && !allowed.includes(origin)) return res.status(403).json({ error: 'Origin nicht erlaubt' });
    next();
  })().catch(next);
}

function publicUser(session) {
  return {
    id: session.user_id,
    email: session.email,
    name: session.name,
    role: session.role,
    employeeId: session.employee_id,
    siteIds: session.site_ids || [],
    totpEnabled: session.totp_enabled
  };
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'wachtwerk-pro', version: '2.2.0' });
  } catch (_) {
    res.status(503).json({ ok: false });
  }
});

// Caddy fragt hier vor der Zertifikatsausstellung, ob die Domain freigegeben ist.
// Die Domain wird vom Benutzer in den Einstellungen eingetragen; ohne Eintrag
// werden keine TLS-Zertifikate ausgestellt.
app.get('/api/tls/allow', async (req, res) => {
  try {
    const settings = await getServerSettings(pool, false);
    const target = settings.publicUrl || process.env.PUBLIC_ORIGIN || '';
    let host = '';
    try { host = new URL(target).hostname.toLowerCase(); } catch (_) { /* keine gültige URL */ }
    const domain = String(req.query.domain || '').toLowerCase().replace(/\.$/, '');
    if (host && domain === host) return res.status(200).send('ok');
    res.status(403).send('denied');
  } catch (_) {
    res.status(403).send('denied');
  }
});

app.post('/api/auth/login', loginLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return res.status(400).json({ error: 'E-Mail und Passwort erforderlich' });
    const { rows } = await pool.query('SELECT * FROM users WHERE lower(email) = $1 AND status = $2', [email, 'Aktiv']);
    const user = rows[0];
    if (!user || !scryptVerify(password, user.password_hash)) {
      return res.status(401).json({ error: 'E-Mail oder Passwort falsch' });
    }
    await pool.query('DELETE FROM sessions WHERE expires_at < now()');
    const { sid, csrf, expires } = await createSession(user.id, false);
    res.cookie(SESSION_COOKIE, sid, {
      httpOnly: true,
      sameSite: 'lax',
      secure: COOKIE_SECURE,
      expires,
      path: '/'
    });
    res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role, totpEnabled: user.totp_enabled }, csrfToken: csrf, totpRequired: !user.totp_enabled ? 'setup' : 'verify' });
  } catch (err) { next(err); }
});

app.get('/api/auth/me', requireSession(false), async (req, res) => {
  res.json({ user: publicUser(req.session), csrfToken: req.session.csrf_token, totpRequired: !req.session.totp_ok });
});

app.get('/api/auth/totp/setup', requireSession(false), requireCsrf, async (req, res) => {
  if (req.session.totp_enabled) return res.status(409).json({ error: 'TOTP ist bereits aktiviert' });
  const { rows } = await pool.query('SELECT totp_secret FROM users WHERE id = $1', [req.session.user_id]);
  const secret = rows[0]?.totp_secret || generateTotpSecret();
  if (!rows[0]?.totp_secret) await pool.query('UPDATE users SET totp_secret = $1 WHERE id = $2', [secret, req.session.user_id]);
  const label = encodeURIComponent(`Wachtwerk:${req.session.email}`);
  const issuer = encodeURIComponent('Wachtwerk');
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
  const qrDataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 220 });
  res.json({ secret, otpauth: uri, qrDataUrl });
});

app.post('/api/auth/totp/verify', requireSession(false), requireCsrf, async (req, res) => {
  const { rows } = await pool.query('SELECT totp_secret, totp_enabled FROM users WHERE id = $1', [req.session.user_id]);
  const user = rows[0];
  if (!user?.totp_secret) return res.status(400).json({ error: 'Kein TOTP-Secret vorhanden' });
  if (!verifyTotp(user.totp_secret, req.body?.code)) return res.status(401).json({ error: 'Code ungültig' });
  await pool.query('UPDATE users SET totp_enabled = true WHERE id = $1', [req.session.user_id]);
  await pool.query('UPDATE sessions SET totp_ok = true WHERE sid_hash = $1', [req.session.sid_hash]);
  res.json({ ok: true });
});

app.post('/api/auth/logout', requireSession(false), requireCsrf, async (req, res) => {
  await pool.query('DELETE FROM sessions WHERE sid_hash = $1', [req.session.sid_hash]);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/admin/users', requireSession(true), async (req, res) => {
  if (!['admin', 'management'].includes(req.session.role)) return res.status(403).json({ error: 'Keine Berechtigung' });
  const { rows } = await pool.query('SELECT id, email, name, role, status, totp_enabled FROM users ORDER BY created_at');
  res.json({ users: rows });
});

app.get('/api/admin/settings', requireSession(true), async (req, res, next) => {
  try {
    if (!['admin', 'management'].includes(req.session.role)) return res.status(403).json({ error: 'Keine Berechtigung' });
    const settings = await getServerSettings(pool, false);
    res.json({ settings: { ...settings, effectivePublicUrl: settings.publicUrl || process.env.PUBLIC_ORIGIN || '', smtpConfigured: Boolean(smtpConfig({ ...settings, smtpPass: '' })) } });
  } catch (err) { next(err); }
});

app.put('/api/admin/settings', requireSession(true), requireCsrf, requireSameOrigin, async (req, res, next) => {
  try {
    if (req.session.role === 'site_lead') return res.status(403).json({ error: 'Keine Berechtigung' });
    if (!['admin', 'management'].includes(req.session.role)) return res.status(403).json({ error: 'Keine Berechtigung' });
    const body = req.body || {};
    const publicUrl = String(body.publicUrl || '').trim().replace(/\/$/, '');
    if (publicUrl && !/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(publicUrl)) return res.status(400).json({ error: 'Domain muss als vollständige URL angegeben werden, z. B. https://dienstplan.firma.de' });
    const smtpHost = String(body.smtpHost || '').trim();
    const smtpPort = Number(body.smtpPort || 587);
    if (smtpHost && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) return res.status(400).json({ error: 'SMTP-Port ist ungültig' });
    const smtpUser = String(body.smtpUser || '').trim();
    const mailFrom = String(body.mailFrom || '').trim();
    if (mailFrom && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mailFrom)) return res.status(400).json({ error: 'Absenderadresse ist ungültig' });
    if (smtpUser && !body.smtpPass && !body.hasStoredPass) {
      const current = await getServerSettings(pool, false);
      if (!current.hasSmtpPass) return res.status(400).json({ error: 'Für den SMTP-Benutzer fehlt das Passwort' });
    }
    const settings = await saveServerSettings(pool, {
      publicUrl, smtpHost, smtpPort, smtpSecure: Boolean(body.smtpSecure), smtpUser,
      smtpPass: String(body.smtpPass || ''), clearSmtpPass: Boolean(body.clearSmtpPass),
      mailFrom, mailFromName: String(body.mailFromName || '').trim()
    });
    res.json({ ok: true, settings: { ...settings, effectivePublicUrl: settings.publicUrl || process.env.PUBLIC_ORIGIN || '', smtpConfigured: Boolean(smtpConfig({ ...settings, smtpPass: '' })) } });
  } catch (err) { next(err); }
});

app.post('/api/admin/settings/test-mail', requireSession(true), requireCsrf, requireSameOrigin, async (req, res, next) => {
  try {
    if (!['admin', 'management'].includes(req.session.role)) return res.status(403).json({ error: 'Keine Berechtigung' });
    const to = String(req.body?.to || req.session.email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return res.status(400).json({ error: 'Ungültige Empfängeradresse' });
    const result = await sendTestMail(pool, to);
    if (result.unavailable) return res.status(400).json({ error: 'SMTP ist noch nicht konfiguriert. Bitte zuerst Host und Absender speichern.' });
    res.json({ ok: true, to });
  } catch (err) {
    res.status(502).json({ error: 'Versand fehlgeschlagen: ' + String(err.message || err) });
  }
});

app.get('/app', async (req, res, next) => {
  try {
    const session = await loadSession(req);
    if (!session || !session.totp_ok) return res.redirect('/');
    res.sendFile(path.join(__dirname, 'views', 'app.html'));
  } catch (err) { next(err); }
});

app.get('/api/bootstrap', requireSession(true), async (req, res, next) => {
  try {
    const full = await readState(pool);
    const user = { id: req.session.user_id, name: req.session.name, email: req.session.email, role: req.session.role, employeeId: req.session.employee_id, siteIds: req.session.site_ids || [] };
    const state = filterStateForUser(full, user);
    const settings = await getServerSettings(pool, false);
    state.company = { ...(state.company || {}), emailEnabled: Boolean(smtpConfig({ ...settings, smtpPass: '' }) || process.env.SMTP_HOST), publicUrl: settings.publicUrl || process.env.PUBLIC_ORIGIN || '', archiveEndpoint: '/api/archives' };
    res.json({ user, csrfToken: req.session.csrf_token, version: full._version, state });
  } catch (err) { next(err); }
});

app.patch('/api/state', requireSession(true), requireCsrf, requireSameOrigin, async (req, res, next) => {
  const users = req.body?.state?.users;
  if (Array.isArray(users) && users.some(u => u.password && String(u.password).length < 12)) return res.status(400).json({ error: 'Passwort muss mindestens 12 Zeichen haben.' });
  try {
    const user = { id: req.session.user_id, name: req.session.name, email: req.session.email, role: req.session.role, employeeId: req.session.employee_id, siteIds: req.session.site_ids || [] };
    const result = await applyStatePatch(pool, user, req.body?.state, req.body?.version);
    if (result.conflict) return res.status(409).json({ error: 'Konflikt: Der Stand wurde zwischenzeitlich geändert.', version: result.version });
    if (result.forbidden) return res.status(403).json({ error: 'Keine Berechtigung' });
    if (result.validation) return res.status(400).json({ error: result.validation });
    res.json({ ok: true, version: result.version });
  } catch (err) { next(err); }
});

app.post('/api/mail/matrices', requireSession(true), requireCsrf, requireSameOrigin, async (req, res, next) => {
  try {
    if (!['management', 'admin', 'dispatcher', 'site_lead'].includes(req.session.role)) return res.status(403).json({ error: 'Keine Berechtigung' });
    const monthKey = String(req.body?.month || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) return res.status(400).json({ error: 'Ungültiger Monat' });
    const full = await readState(pool);
    const user = { id: req.session.user_id, name: req.session.name, email: req.session.email, role: req.session.role, employeeId: req.session.employee_id, siteIds: req.session.site_ids || [] };
    let siteIds = Array.isArray(req.body?.siteIds) && req.body.siteIds.length ? req.body.siteIds : full.sites.map(s => s.id);
    if (req.session.role === 'site_lead') {
      const scope = scopeFor(full, user);
      siteIds = siteIds.filter(id => scope.siteIds.includes(id));
      if (!siteIds.length) return res.status(403).json({ error: 'Keine Objekte im eigenen Bereich' });
    }
    const result = await sendMatrices(pool, full, { monthKey, siteIds, user });
    if (result.unavailable) return res.status(503).json({ error: 'SMTP ist nicht konfiguriert.' });
    res.json(result);
  } catch (err) { next(err); }
});

app.get('/api/archives', requireSession(true), async (req, res, next) => {
  try {
    const siteId = String(req.query.siteId || '');
    const month = String(req.query.month || '');
    if (!siteId || !month) return res.status(400).json({ error: 'siteId und month erforderlich' });
    if (req.session.role === 'site_lead') {
      const full = await readState(pool);
      const user = { id: req.session.user_id, role: req.session.role, siteIds: req.session.site_ids || [] };
      if (!scopeFor(full, user).siteIds.includes(siteId)) return res.status(403).json({ error: 'Keine Berechtigung' });
    }
    const { rows } = await pool.query('SELECT * FROM schedule_versions WHERE site_id = $1 AND month = $2 ORDER BY version', [siteId, month]);
    res.json({ siteId, month, versions: rows.map(r => ({ version: r.version, siteId: r.site_id, siteName: r.site_name, month: r.month, monthLabel: r.month_label, createdAt: r.created_at, createdBy: r.created_by, recipients: r.recipients, shiftCount: r.shift_count, storage: 'server' })) });
  } catch (err) { next(err); }
});

app.use(express.static(PUBLIC_DIR, { dotfiles: 'deny', index: 'index.html', maxAge: 0, etag: true, setHeaders: (res, filePath) => { if (/\.(html|js|css)$/.test(filePath)) res.setHeader('Cache-Control', 'no-store'); } }));
app.get(/.*/, (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Interner Fehler' });
});

async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  await pool.query(schema);
}

async function seed() {
  const email = String(process.env.ADMIN_EMAIL || 'admin@example.invalid').toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || 'ChangeMe-Now-2026!');
  const name = process.env.ADMIN_NAME || 'Administrator';
  const { rows } = await pool.query('SELECT id FROM users WHERE lower(email) = $1', [email]);
  if (!rows.length) {
    await pool.query(
      'INSERT INTO users (id, email, name, role, password_hash, status) VALUES ($1,$2,$3,$4,$5,$6)',
      ['u-admin', email, name, 'admin', scryptHash(password), 'Aktiv']
    );
    console.log(`Admin angelegt: ${email}`);
  }
}

async function seedTestData() {
  await pool.query("INSERT INTO meta (id, version) VALUES (1,1) ON CONFLICT (id) DO NOTHING");
  const seedSetting = process.env.SEED_TEST_DATA;
  if (seedSetting === 'false') return;
  if (!seedSetting && process.env.NODE_ENV === 'production') return;
  const count = await pool.query('SELECT count(*)::int AS n FROM employees');
  if (count.rows[0].n > 0) return;
  const seedFile = path.join(__dirname, '..', 'db', 'seed-state.json');
  if (!fs.existsSync(seedFile)) return;
  const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
  const testPassword = String(process.env.TEST_DATA_PASSWORD || 'Test-2026!Change');
  for (const u of seed.users || []) {
    await pool.query(
      `INSERT INTO users (id,email,name,role,password_hash,employee_id,site_ids,status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
      [u.id, u.email, u.name, u.role, scryptHash(testPassword), u.employeeId || null, JSON.stringify(u.siteIds || []), u.status || 'Aktiv']
    );
  }
  for (const e of seed.employees || []) await pool.query('INSERT INTO employees (id, number, data) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING', [e.id, e.number || '', e]);
  for (const c of seed.customers || []) await pool.query('INSERT INTO customers (id, data) VALUES ($1,$2) ON CONFLICT (id) DO NOTHING', [c.id, c]);
  for (const s of seed.sites || []) await pool.query('INSERT INTO sites (id, customer_id, data) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING', [s.id, s.customerId || null, s]);
  for (const s of seed.shifts || []) await pool.query('INSERT INTO shifts (id, site_id, date, start_time, end_time, employee_id, data) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING', [s.id, s.siteId, s.date, s.start, s.end, s.employeeId || null, s]);
  for (const a of seed.absences || []) await pool.query('INSERT INTO absences (id, employee_id, date, data) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING', [a.id, a.employeeId, a.date, a]);
  for (const r of seed.requests || []) await pool.query('INSERT INTO requests (id, employee_id, status, data) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING', [r.id, r.employeeId, r.status || 'offen', r]);
  for (const c of seed.coverages || []) await pool.query('INSERT INTO coverages (id, user_id, site_id, from_date, to_date, data) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING', [c.id, c.userId, c.siteId, c.from, c.to, c]);
  for (const c of seed.changeLog || []) await pool.query('INSERT INTO change_log (id, at, employee_id, site_id, data) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [c.id, c.at || new Date().toISOString(), c.employeeId || null, c.siteId || null, c]);
  for (const [employeeId, seenAt] of Object.entries(seed.changeSeen || {})) await pool.query('INSERT INTO change_seen (employee_id, seen_at) VALUES ($1,$2) ON CONFLICT (employee_id) DO NOTHING', [employeeId, seenAt]);
  await pool.query('INSERT INTO settings (id, data) VALUES (1,$1) ON CONFLICT (id) DO NOTHING', [stripSecrets(seed.company || {})]);
  await pool.query('UPDATE meta SET last_dispatch_at = $1, highlights_cleared_at = $2 WHERE id = 1', [seed.lastDispatchAt || null, seed.highlightsClearedAt || null]);
  console.log(`Testdaten geladen (${(seed.employees || []).length} Mitarbeiter).`);
}

async function waitForDb() {
  for (let i = 0; i < 30; i++) {
    try { await pool.query('SELECT 1'); return; } catch (_) { await new Promise(r => setTimeout(r, 1000)); }
  }
  throw new Error('Datenbank nicht erreichbar');
}

(async () => {
  await waitForDb();
  await migrate();
  await seed();
  await seedTestData();
  app.listen(PORT, HOST, () => console.log(`Wachtwerk Pro läuft auf http://${HOST}:${PORT}`));
})().catch((err) => { console.error(err); process.exit(1); });
