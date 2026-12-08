'use strict';

const express = require('express');
const helmet = require('helmet');
const path = require('path');
const { loadConfig } = require('./config');
const { createPool } = require('./db/pool');
const { migrate } = require('./db/migrate');
const { healthRoute } = require('./routes/health');
const { publicRoutes } = require('./routes/public');
const { adminRoutes } = require('./routes/admin');
const { requestId } = require('./middleware/request-id');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function createApp({ pool, config }) {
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
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  }));
  app.use(express.json({ limit: '256kb' }));

  app.use(requestId());

  app.get('/api/health', healthRoute(pool));
  app.use('/api/v1', publicRoutes(pool, config));
  app.use('/admin/api', adminRoutes(pool, config));
  app.get('/admin', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));
  app.use(express.static(PUBLIC_DIR, {
    dotfiles: 'deny',
    index: 'index.html',
    maxAge: 0,
    setHeaders: (res, filePath) => {
      if (/\.(html|js|css)$/.test(filePath)) res.setHeader('Cache-Control', 'no-store');
    }
  }));
  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Interner Fehler' });
  });

  return app;
}

async function waitForDb(pool, attempts = 30) {
  for (let i = 0; i < attempts; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (_) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error('Datenbank nicht erreichbar');
}

async function bootstrap(pool, config) {
  await pool.query(`
    INSERT INTO license_signing_keys (kid, algorithm, public_key_pem, status)
    VALUES ($1,'Ed25519',$2,'aktiv')
    ON CONFLICT (kid) DO UPDATE
      SET algorithm='Ed25519',
          public_key_pem=EXCLUDED.public_key_pem,
          status='aktiv',
          retired_at=NULL
  `, [config.signingKeyId, config.signingPublicKeyPem]);

  await pool.query(`
    INSERT INTO license_admin_users (id,email,password_hash,status)
    VALUES ('admin-primary',$1,$2,'aktiv')
    ON CONFLICT (id) DO UPDATE
      SET email=EXCLUDED.email,
          password_hash=EXCLUDED.password_hash,
          status='aktiv'
  `, [config.adminEmail, config.adminPasswordHash]);
}

async function start() {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  await waitForDb(pool);
  await migrate(pool, path.join(__dirname, '..', 'migrations'));
  await bootstrap(pool, config);
  const app = createApp({ pool, config });
  app.listen(config.port, config.host, () => {
    console.log(`Lizenzserver läuft auf http://${config.host}:${config.port}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { createApp, waitForDb, bootstrap, start };
