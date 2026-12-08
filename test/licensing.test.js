'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  evaluateLicenseState,
  hasFeature,
  canonicalStringify,
  canManageLicense
} = require('../server/licensing/license-verifier');
const {
  isMutationMethod,
  isLicenseGuardExempt
} = require('../server/licensing/license-middleware');

function createArtifact(privateKey) {
  const payload = {
    licenseId: 'license-test',
    tenantId: 'tenant-test',
    product: 'wachtwerk-pro',
    edition: 'pro',
    issuedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2027-01-01T00:00:00.000Z',
    offlineGraceDays: 7,
    entitlements: {
      scheduling: { enabled: true, limitValue: null },
      mail: { enabled: true, limitValue: null },
      time_tracking: { enabled: true, limitValue: null }
    }
  };
  const signature = crypto.sign(null, Buffer.from(canonicalStringify(payload), 'utf8'), privateKey);
  return {
    alg: 'Ed25519',
    kid: 'test-key',
    payload,
    signature: signature.toString('base64url')
  };
}

test('Wachtwerk license verifier accepts a valid signed artifact', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(privateKey);
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const row = {
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'active',
    entitlements: artifact.payload.entitlements,
    expires_at: null,
    last_verified_at: new Date('2026-12-08T09:00:00.000Z')
  };
  const state = evaluateLicenseState(row, publicKeyPem, {
    now: new Date('2026-12-08T10:00:00.000Z')
  });
  assert.equal(state.status, 'active');
  assert.equal(hasFeature(state, 'mail'), true);
  assert.equal(hasFeature(state, 'time_tracking'), true);
  assert.equal(hasFeature(state, 'archives'), false);
});

test('Wachtwerk license verifier rejects tampering and unknown public key', () => {
  const first = crypto.generateKeyPairSync('ed25519');
  const second = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(first.privateKey);
  artifact.payload.edition = 'enterprise';
  const publicKeyPem = second.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const row = {
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'active',
    entitlements: {},
    last_verified_at: new Date('2026-12-08T10:00:00.000Z')
  };
  const state = evaluateLicenseState(row, publicKeyPem, { now: new Date('2026-12-08T10:30:00.000Z') });
  assert.equal(state.status, 'invalid');
  assert.equal(state.entitled, false);
});

test('Wachtwerk license verifier expires offline grace after seven days', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(privateKey);
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const row = {
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'offline',
    entitlements: artifact.payload.entitlements,
    last_verified_at: new Date('2026-12-01T10:00:00.000Z')
  };
  const before = evaluateLicenseState(row, publicKeyPem, {
    now: new Date('2026-12-08T10:00:00.000Z')
  });
  const after = evaluateLicenseState(row, publicKeyPem, {
    now: new Date('2026-12-08T10:00:00.001Z')
  });
  assert.equal(before.status, 'offline');
  assert.equal(after.status, 'offline_expired');
});

test('Wachtwerk license migration is additive and contains no destructive SQL', () => {
  const migrationPath = path.join(__dirname, '..', 'db', 'migrations', '002_license_integration.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.doesNotMatch(sql, /\b(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE\s+FROM)\b/i);
  for (const table of ['license_local_state', 'license_installations', 'license_verifications']) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`, 'i'));
  }
});

test('external license activation allows an absent optional activation token', () => {
  const serverPath = path.join(__dirname, '..', 'server', 'index.js');
  const source = fs.readFileSync(serverPath, 'utf8');
  assert.match(source, /LICENSE_SERVER_URL\s*=\s*String\(process\.env\.LICENSE_SERVER_URL/);
  assert.match(source, /if\s+\(LICENSE_SERVER_ACTIVATION_TOKEN\)\s*\{/);
  assert.match(source, /headers\.Authorization\s*=\s*`Bearer \$\{LICENSE_SERVER_ACTIVATION_TOKEN\}`/);
  assert.doesNotMatch(source, /Lizenzserver-Token fehlt/);
  assert.doesNotMatch(source, /!LICENSE_SERVER_URL\s*\|\|\s*!LICENSE_SERVER_ACTIVATION_TOKEN/);
});

test('global license guard exempts login, TOTP, logout and license management but blocks all API mutations otherwise', () => {
  assert.equal(isMutationMethod('GET'), false);
  assert.equal(isMutationMethod('PATCH'), true);
  assert.equal(isMutationMethod('DELETE'), true);
  assert.equal(isLicenseGuardExempt({ method: 'POST', originalUrl: '/api/auth/login' }), true);
  assert.equal(isLicenseGuardExempt({ method: 'POST', originalUrl: '/api/auth/totp/verify' }), true);
  assert.equal(isLicenseGuardExempt({ method: 'POST', originalUrl: '/api/auth/logout' }), true);
  assert.equal(isLicenseGuardExempt({ method: 'POST', originalUrl: '/api/license/activate' }), true);
  assert.equal(isLicenseGuardExempt({ method: 'GET', originalUrl: '/api/license/status' }), true);
  assert.equal(isLicenseGuardExempt({ method: 'PATCH', originalUrl: '/api/state' }), false);
  assert.equal(isLicenseGuardExempt({ method: 'POST', originalUrl: '/api/time-tracking/devices' }), false);
  assert.equal(isLicenseGuardExempt({ method: 'PUT', originalUrl: '/api/admin/settings' }), false);
});

test('license management is restricted to management and admin roles', () => {
  for (const role of ['management', 'admin']) assert.equal(canManageLicense(role), true);
  for (const role of ['dispatcher', 'site_lead', 'employee', '', null]) assert.equal(canManageLicense(role), false);
});

test('signed license activation and remote outage remain fail closed outside offline grace', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(privateKey);
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const row = {
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'active',
    entitlements: artifact.payload.entitlements,
    last_verified_at: new Date('2026-12-08T10:00:00.000Z')
  };
  const remoteAvailable = evaluateLicenseState(row, publicKeyPem, {
    now: new Date('2026-12-08T10:30:00.000Z'),
    source: 'offline'
  });
  assert.equal(remoteAvailable.status, 'offline');
  assert.equal(remoteAvailable.entitled, true);

  const remoteOutageAfterGrace = evaluateLicenseState({
    ...row,
    last_verified_at: new Date('2026-12-01T10:00:00.000Z')
  }, publicKeyPem, {
    now: new Date('2026-12-08T10:00:00.001Z'),
    source: 'offline'
  });
  assert.equal(remoteOutageAfterGrace.status, 'offline_expired');
  assert.equal(remoteOutageAfterGrace.entitled, false);
});

test('missing, revoked, expired and tampered licenses are not entitled', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(privateKey);
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  assert.equal(evaluateLicenseState(null, publicKeyPem, { now: new Date('2026-12-08T10:00:00Z') }).entitled, false);

  const revoked = evaluateLicenseState({
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'revoked',
    entitlements: {},
    last_verified_at: new Date('2026-12-08T10:00:00Z')
  }, publicKeyPem, { now: new Date('2026-12-08T10:30:00Z') });
  assert.equal(revoked.status, 'revoked');
  assert.equal(revoked.entitled, false);

  const expiredArtifact = createArtifact(privateKey);
  expiredArtifact.payload.expiresAt = '2026-12-01T00:00:00.000Z';
  expiredArtifact.signature = crypto.sign(
    null,
    Buffer.from(canonicalStringify(expiredArtifact.payload), 'utf8'),
    privateKey
  ).toString('base64url');
  const expired = evaluateLicenseState({
    license_id: 'license-test',
    kid: 'test-key',
    artifact: expiredArtifact,
    status: 'active',
    entitlements: expiredArtifact.payload.entitlements,
    last_verified_at: new Date('2026-12-08T10:00:00Z')
  }, publicKeyPem, { now: new Date('2026-12-08T10:30:00Z') });
  assert.equal(expired.status, 'expired');
  assert.equal(expired.entitled, false);
});

test('module entitlements are checked independently from global signed-license validity', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(privateKey);
  artifact.payload.entitlements = {
    scheduling: { enabled: true, limitValue: null },
    mail: { enabled: false, limitValue: null },
    time_tracking: { enabled: true, limitValue: null }
  };
  artifact.signature = crypto.sign(
    null,
    Buffer.from(canonicalStringify(artifact.payload), 'utf8'),
    privateKey
  ).toString('base64url');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const state = evaluateLicenseState({
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'active',
    entitlements: artifact.payload.entitlements,
    last_verified_at: new Date('2026-12-08T10:00:00Z')
  }, publicKeyPem, { now: new Date('2026-12-08T10:30:00Z'), source: 'active' });
  assert.equal(state.entitled, true);
  assert.equal(hasFeature(state, 'scheduling'), true);
  assert.equal(hasFeature(state, 'mail'), false);
  assert.equal(hasFeature(state, 'time_tracking'), true);
  assert.equal(hasFeature(state, 'archives'), false);
});

test('wrong product and missing public key cannot activate an installation', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = createArtifact(privateKey);
  artifact.payload.product = 'other-product';
  artifact.signature = crypto.sign(
    null,
    Buffer.from(canonicalStringify(artifact.payload), 'utf8'),
    privateKey
  ).toString('base64url');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  assert.equal(evaluateLicenseState({
    license_id: 'license-test',
    kid: 'test-key',
    artifact,
    status: 'active',
    entitlements: {},
    last_verified_at: new Date('2026-12-08T10:00:00Z')
  }, publicKeyPem, { now: new Date('2026-12-08T10:30:00Z') }).entitled, false);
  assert.equal(evaluateLicenseState({
    license_id: 'license-test',
    kid: 'test-key',
    artifact: createArtifact(privateKey),
    status: 'active',
    entitlements: {},
    last_verified_at: new Date('2026-12-08T10:00:00Z')
  }, '', { now: new Date('2026-12-08T10:30:00Z') }).reason, 'public_key_missing');
});

test('read and export routes remain accessible while mutations require a global valid license', () => {
  const indexPath = path.join(__dirname, '..', 'server', 'index.js');
  const indexSource = fs.readFileSync(indexPath, 'utf8');
  assert.match(indexSource, /app\.use\('\/api', requireGlobalLicenseGuard\(pool, LICENSE_PUBLIC_KEY_PEM\)\)/);
  assert.match(indexSource, /app\.get\('\/api\/archives', requireSession\(true\)/);
  assert.doesNotMatch(indexSource, /app\.get\('\/api\/archives', requireSession\(true\), requireLicenseFeature/);

  const routerPath = path.join(__dirname, '..', 'server', 'time-tracking', 'time-tracking-router.js');
  const routerSource = fs.readFileSync(routerPath, 'utf8');
  assert.match(routerSource, /const licensedRead = \[requireSession\(true\)\]/);
  assert.match(routerSource, /const licensedMutation = \[[\s\S]*requireLicenseFeature\('time_tracking'/);
  assert.match(routerSource, /router\.get\('\/terminal\/status', async/);
});
