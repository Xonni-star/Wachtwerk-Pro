'use strict';

const express = require('express');
const crypto = require('crypto');
const {
  activateLicense,
  statusLicense
} = require('../licensing/license-service');

function safeTokenMatch(actual, expected) {
  const a = Buffer.from(String(actual || ''));
  const b = Buffer.from(String(expected || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function activationAuth(config) {
  return (req, res, next) => {
    const header = String(req.get('authorization') || '');
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!safeTokenMatch(token, config.activationApiToken)) {
      return res.status(401).json({ error: 'Nicht autorisiert' });
    }
    next();
  };
}

function publicRoutes(pool, config) {
  const router = express.Router();

  router.get('/public-key/:kid', async (req, res, next) => {
    try {
      const kid = String(req.params.kid || '').slice(0, 200);
      const { rows } = await pool.query(
        `SELECT kid,algorithm,public_key_pem,status
           FROM license_signing_keys
          WHERE kid=$1`,
        [kid]
      );
      if (!rows.length || rows[0].status !== 'aktiv') {
        return res.status(404).json({ error: 'Signierschluessel nicht gefunden' });
      }
      res.json({
        kid: rows[0].kid,
        algorithm: rows[0].algorithm,
        publicKeyPem: rows[0].public_key_pem
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/activate', activationAuth(config), async (req, res, next) => {
    try {
      const result = await activateLicense(
        pool,
        config,
        {
          artifact: req.body?.artifact,
          installationId: req.body?.installationId
        },
        { requestId: req.requestId }
      );
      res.json(result);
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
      next(error);
    }
  });

  router.post('/status', activationAuth(config), async (req, res, next) => {
    try {
      const result = await statusLicense(
        pool,
        config,
        {
          licenseId: req.body?.licenseId,
          installationId: req.body?.installationId
        },
        { requestId: req.requestId }
      );
      res.json(result);
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
      next(error);
    }
  });

  return router;
}

module.exports = { publicRoutes, safeTokenMatch };
