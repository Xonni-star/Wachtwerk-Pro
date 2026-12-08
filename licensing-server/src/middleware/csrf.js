'use strict';

function requireCsrf(req, res, next) {
  if (!req.admin) return res.status(401).json({ error: 'Nicht angemeldet' });
  const token = req.get('x-csrf-token') || '';
  if (token !== req.admin.csrf_token) {
    return res.status(403).json({ error: 'CSRF-Token ungueltig' });
  }
  next();
}

function requireSameOrigin(config) {
  return (req, res, next) => {
    const origin = req.get('origin');
    if (!origin) return next();
    try {
      if (new URL(origin).host === req.get('host')) return next();
    } catch (_) {
      return res.status(403).json({ error: 'Origin ungueltig' });
    }
    if (config.publicOrigin && origin.replace(/\/$/, '') === config.publicOrigin) return next();
    return res.status(403).json({ error: 'Origin nicht erlaubt' });
  };
}

module.exports = { requireCsrf, requireSameOrigin };
