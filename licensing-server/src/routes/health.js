'use strict';

function healthRoute(pool) {
  return async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({
        ok: true,
        service: 'wachtwerk-license-server',
        version: '0.1.0',
        offlineGraceDays: 7
      });
    } catch (_) {
      res.status(503).json({ ok: false, service: 'wachtwerk-license-server' });
    }
  };
}

module.exports = { healthRoute };
