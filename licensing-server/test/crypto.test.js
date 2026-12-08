'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  createLicenseArtifact,
  verifyLicenseArtifact
} = require('../src/crypto/license-signing');

function keyPair() {
  return crypto.generateKeyPairSync('ed25519');
}

test('Ed25519 license artifact is valid and contains no private key', () => {
  const { privateKey, publicKey } = keyPair();
  const artifact = createLicenseArtifact({
    licenseId: 'lic-verified',
    tenantId: 'tenant-verified',
    product: 'wachtwerk-pro',
    edition: 'pro',
    issuedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2027-01-01T00:00:00.000Z',
    entitlements: { scheduling: { enabled: true } },
    kid: 'key-verified',
    privateKey
  });

  assert.equal(artifact.alg, 'Ed25519');
  assert.equal(artifact.kid, 'key-verified');
  assert.equal(JSON.stringify(artifact).includes(privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()), false);
  assert.equal(verifyLicenseArtifact(artifact, publicKey).valid, true);
});

test('Tampered payload and wrong public key are rejected', () => {
  const first = keyPair();
  const second = keyPair();
  const artifact = createLicenseArtifact({
    licenseId: 'lic-tamper',
    tenantId: 'tenant-tamper',
    product: 'wachtwerk-pro',
    edition: 'pro',
    issuedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2027-01-01T00:00:00.000Z',
    entitlements: { scheduling: { enabled: true } },
    kid: 'key-tamper',
    privateKey: first.privateKey
  });
  const tampered = JSON.parse(JSON.stringify(artifact));
  tampered.payload.edition = 'enterprise';

  assert.equal(verifyLicenseArtifact(tampered, first.publicKey).code, 'invalid_signature');
  assert.equal(verifyLicenseArtifact(artifact, second.publicKey).code, 'invalid_signature');
  assert.equal(verifyLicenseArtifact(artifact, first.publicKey, { expectedKid: 'other-key' }).code, 'unknown_kid');
});
