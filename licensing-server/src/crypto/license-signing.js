'use strict';

const crypto = require('crypto');

function canonicalStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalStringify(value[key])}`).join(',')}}`;
}

function toBase64Url(buffer) {
  return Buffer.from(buffer).toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(value) {
  const text = String(value || '');
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('Ungültige Base64URL-Signatur');
  const padding = '='.repeat((4 - (text.length % 4)) % 4);
  return Buffer.from(text.replace(/-/g, '+').replace(/_/g, '/') + padding, 'base64');
}

function createLicenseArtifact({
  licenseId,
  tenantId,
  product,
  edition,
  issuedAt,
  expiresAt,
  entitlements,
  kid,
  privateKey
}) {
  if (!privateKey || privateKey.asymmetricKeyType !== 'ed25519') {
    throw new Error('Für die Lizenzsignatur wird ein Ed25519-Privatschlüssel benötigt');
  }
  if (!kid || !licenseId || !tenantId) {
    throw new Error('Lizenz-ID, Tenant-ID und KID sind Pflichtfelder');
  }

  const payload = {
    licenseId: String(licenseId),
    tenantId: String(tenantId),
    product: String(product || ''),
    edition: String(edition || ''),
    issuedAt: new Date(issuedAt).toISOString(),
    expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    offlineGraceDays: 7,
    entitlements: entitlements && typeof entitlements === 'object' ? entitlements : {}
  };
  const canonical = canonicalStringify(payload);
  const signature = crypto.sign(null, Buffer.from(canonical, 'utf8'), privateKey);
  return {
    alg: 'Ed25519',
    kid: String(kid),
    payload,
    signature: toBase64Url(signature)
  };
}

function verifyLicenseArtifact(artifact, publicKey, options = {}) {
  if (!artifact || typeof artifact !== 'object') {
    return { valid: false, code: 'invalid_artifact' };
  }
  if (artifact.alg !== 'Ed25519') {
    return { valid: false, code: 'unsupported_algorithm' };
  }
  if (!artifact.kid || !artifact.payload || typeof artifact.payload !== 'object') {
    return { valid: false, code: 'invalid_artifact' };
  }
  if (!publicKey || publicKey.asymmetricKeyType !== 'ed25519') {
    return { valid: false, code: 'invalid_public_key' };
  }
  if (options.expectedKid && artifact.kid !== options.expectedKid) {
    return { valid: false, code: 'unknown_kid' };
  }
  try {
    const signature = fromBase64Url(artifact.signature);
    const canonical = canonicalStringify(artifact.payload);
    const valid = crypto.verify(null, Buffer.from(canonical, 'utf8'), publicKey, signature);
    if (!valid) return { valid: false, code: 'invalid_signature' };
  } catch (_) {
    return { valid: false, code: 'invalid_signature' };
  }
  return { valid: true, payload: artifact.payload };
}

module.exports = {
  canonicalStringify,
  toBase64Url,
  fromBase64Url,
  createLicenseArtifact,
  verifyLicenseArtifact
};
