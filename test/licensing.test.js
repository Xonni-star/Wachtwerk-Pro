'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  evaluateLicenseState,
  hasFeature,
  canonicalStringify
} = require('../server/licensing/license-verifier');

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
