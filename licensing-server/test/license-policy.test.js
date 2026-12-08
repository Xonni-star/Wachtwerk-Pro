'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createLicenseArtifact } = require('../src/crypto/license-signing');
const { evaluateLicenseArtifact } = require('../src/licensing/license-policy');

function activeArtifact(privateKey) {
  return createLicenseArtifact({
    licenseId: 'lic-policy',
    tenantId: 'tenant-policy',
    product: 'wachtwerk-pro',
    edition: 'pro',
    issuedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2027-01-01T00:00:00.000Z',
    entitlements: {
      scheduling: { enabled: true },
      employee_export: { enabled: true }
    },
    kid: 'key-policy',
    privateKey
  });
}

test('Active signed license exposes server-side entitlements', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const result = evaluateLicenseArtifact({
    artifact: activeArtifact(privateKey),
    publicKey,
    now: new Date('2026-06-01T00:00:00.000Z'),
    lastVerifiedAt: new Date('2026-06-01T00:00:00.000Z')
  });
  assert.equal(result.status, 'active');
  assert.equal(result.entitled, true);
  assert.equal(result.entitlements.scheduling.enabled, true);
  assert.equal(result.offlineGraceDays, 7);
});

test('Offline grace expires after seven days', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = activeArtifact(privateKey);
  const now = new Date('2026-06-08T00:00:00.000Z');
  const lastVerifiedAt = new Date('2026-06-01T00:00:00.000Z');

  assert.equal(evaluateLicenseArtifact({ artifact, publicKey, now, lastVerifiedAt }).status, 'active');
  now.setUTCDate(now.getUTCDate() + 1);
  assert.equal(evaluateLicenseArtifact({ artifact, publicKey, now, lastVerifiedAt }).status, 'offline_expired');
});

test('Revoked and expired licenses are not entitled', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const artifact = activeArtifact(privateKey);
  assert.equal(evaluateLicenseArtifact({
    artifact,
    publicKey,
    now: new Date('2026-06-01T00:00:00.000Z'),
    revoked: true
  }).status, 'revoked');

  const expired = createLicenseArtifact({
    licenseId: 'lic-expired',
    tenantId: 'tenant-expired',
    product: 'wachtwerk-pro',
    edition: 'pro',
    issuedAt: '2025-01-01T00:00:00.000Z',
    expiresAt: '2026-01-01T00:00:00.000Z',
    entitlements: {},
    kid: 'key-expired',
    privateKey
  });
  assert.equal(evaluateLicenseArtifact({
    artifact: expired,
    publicKey,
    now: new Date('2026-06-01T00:00:00.000Z')
  }).status, 'expired');
});
