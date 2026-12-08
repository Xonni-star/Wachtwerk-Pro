'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  COOKIE,
  scryptVerify,
  createAdminSession,
  loadAdminSession,
  requireAdmin,
  loginLimiter
} = require('../middleware/admin-auth');
const { requireCsrf, requireSameOrigin } = require('../middleware/csrf');
const {
  createTenant,
  listTenants,
  createLicense,
  listLicenses,
  getLicenseArtifact,
  revokeLicense,
  listAudit
} = require('../licensing/license-service');

function adminRoutes(pool, config) {
  const router = express.Router();
  const requireAdminSession = requireAdmin(pool);
  const sameOrigin = requireSameOrigin(config);

  router.post('/login', loginLimiter, sameOrigin, async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) {
        return res.status(400).json({ error: 'E-Mail und Passwort erforderlich' });
      }
      const { rows } = await pool.query(
        `SELECT id,email,password_hash,status
           FROM license_admin_users
          WHERE lower(email)= $1`,
        [email]
      );
      const user = rows[0];
      if (!user || user.status !== 'aktiv' || !scryptVerify(password, user.password_hash)) {
        return res.status(401).json({ error: 'E-Mail oder Passwort falsch' });
      }
      const session = await createAdminSession(pool, user.id, config);
      res.cookie(COOKIE, session.sid, {
        httpOnly: true,
        sameSite: 'strict',
        secure: config.cookieSecure,
        expires: session.expires,
        path: '/'
      });
      res.json({ ok: true, csrfToken: session.csrf, email: user.email });
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', requireAdminSession, requireCsrf, sameOrigin, async (req, res, next) => {
    try {
      await pool.query(
        'DELETE FROM license_admin_sessions WHERE sid_hash=$1',
        [req.admin.sid_hash]
      );
      res.clearCookie(COOKIE, { path: '/' });
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAdminSession, async (req, res) => {
    res.json({
      user: { id: req.admin.user_id, email: req.admin.email },
      csrfToken: req.admin.csrf_token
    });
  });

  router.get('/tenants', requireAdminSession, async (req, res, next) => {
    try {
      res.json({ tenants: await listTenants(pool) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/tenants', requireAdminSession, requireCsrf, sameOrigin, async (req, res, next) => {
    try {
      const tenant = await createTenant(pool, { name: req.body?.name }, {
        actor: req.admin.email,
        requestId: req.requestId
      });
      res.status(201).json({ tenant });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
      next(error);
    }
  });

  router.get('/licenses', requireAdminSession, async (req, res, next) => {
    try {
      res.json({ licenses: await listLicenses(pool) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/licenses', requireAdminSession, requireCsrf, sameOrigin, async (req, res, next) => {
    try {
      const license = await createLicense(pool, config, {
        tenantId: req.body?.tenantId,
        product: req.body?.product,
        edition: req.body?.edition,
        expiresAt: req.body?.expiresAt,
        entitlements: req.body?.entitlements
      }, {
        actor: req.admin.email,
        requestId: req.requestId
      });
      res.status(201).json({ license });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
      next(error);
    }
  });

  router.get('/licenses/:id/artifact', requireAdminSession, async (req, res, next) => {
    try {
      const license = await getLicenseArtifact(pool, req.params.id);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${req.params.id}.license.json"`);
      res.json(license.artifact);
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
      next(error);
    }
  });

  router.post('/licenses/:id/revoke', requireAdminSession, requireCsrf, sameOrigin, async (req, res, next) => {
    try {
      const result = await revokeLicense(pool, req.params.id, {
        reason: req.body?.reason
      }, {
        actor: req.admin.email,
        requestId: req.requestId
      });
      res.json({ license: result });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
      next(error);
    }
  });

  router.get('/audit', requireAdminSession, async (req, res, next) => {
    try {
      res.json({ entries: await listAudit(pool) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { adminRoutes };
