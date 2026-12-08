'use strict';

const crypto = require('crypto');

function scryptHashFormatValid(value) {
  return /^scrypt\$\d+\$\d+\$\d+\$[0-9a-f]+\$[0-9a-f]+$/i.test(String(value || ''));
}

function normalizePem(value) {
  return String(value || '').replace(/\\n/g, '\n').trim();
}

function loadConfig(env = process.env) {
  const required = {
    DATABASE_URL: env.DATABASE_URL,
    LICENSE_SIGNING_PRIVATE_KEY_PEM: normalizePem(env.LICENSE_SIGNING_PRIVATE_KEY_PEM),
    LICENSE_SIGNING_KEY_ID: env.LICENSE_SIGNING_KEY_ID,
    LICENSE_ADMIN_EMAIL: env.LICENSE_ADMIN_EMAIL,
    LICENSE_ADMIN_PASSWORD_HASH: env.LICENSE_ADMIN_PASSWORD_HASH,
    LICENSE_ACTIVATION_API_TOKEN: env.LICENSE_ACTIVATION_API_TOKEN
  };
  const missing = Object.entries(required).filter(([, value]) => !String(value || '').trim()).map(([key]) => key);
  if (missing.length) throw new Error(`Fehlende Pflichtkonfiguration: ${missing.join(', ')}`);

  if (!scryptHashFormatValid(required.LICENSE_ADMIN_PASSWORD_HASH)) {
    throw new Error('LICENSE_ADMIN_PASSWORD_HASH muss ein Scrypt-Hash im erwarteten Format sein');
  }
  if (String(required.LICENSE_ACTIVATION_API_TOKEN).length < 32) {
    throw new Error('LICENSE_ACTIVATION_API_TOKEN muss mindestens 32 Zeichen lang sein');
  }

  let privateKey;
  try {
    privateKey = crypto.createPrivateKey(required.LICENSE_SIGNING_PRIVATE_KEY_PEM);
  } catch (_) {
    throw new Error('LICENSE_SIGNING_PRIVATE_KEY_PEM ist kein gültiger privater Schlüssel');
  }
  if (privateKey.asymmetricKeyType !== 'ed25519') {
    throw new Error('Der Signaturschlüssel muss Ed25519 sein');
  }

  const publicKey = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }).toString();
  const sessionHours = Number(env.SESSION_HOURS || 8);
  if (!Number.isInteger(sessionHours) || sessionHours < 1 || sessionHours > 24) {
    throw new Error('SESSION_HOURS muss eine ganze Zahl zwischen 1 und 24 sein');
  }

  return {
    port: Number(env.PORT || 8096),
    host: env.HOST || '0.0.0.0',
    databaseUrl: required.DATABASE_URL,
    signingPrivateKeyPem: required.LICENSE_SIGNING_PRIVATE_KEY_PEM,
    signingPrivateKey: privateKey,
    signingPublicKeyPem: publicKey,
    signingKeyId: String(required.LICENSE_SIGNING_KEY_ID).trim(),
    adminEmail: String(required.LICENSE_ADMIN_EMAIL).trim().toLowerCase(),
    adminPasswordHash: required.LICENSE_ADMIN_PASSWORD_HASH,
    activationApiToken: required.LICENSE_ACTIVATION_API_TOKEN,
    publicOrigin: env.PUBLIC_ORIGIN ? String(env.PUBLIC_ORIGIN).replace(/\/$/, '') : '',
    cookieSecure: env.COOKIE_SECURE === 'true',
    sessionHours,
    offlineGraceDays: 7
  };
}

module.exports = { loadConfig, scryptHashFormatValid };
