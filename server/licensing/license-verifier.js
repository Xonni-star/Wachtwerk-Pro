'use strict';

const crypto = require('crypto');

function canonicalStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalStringify(value[key])}`).join(',')}}`;
}

function fromBase64Url(value) {
  const text = String(value || '');
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('Ungültige Signatur');
  const padding = '='.repeat((4 - (text.length % 4)) % 4);
  return Buffer.from(text.replace(/-/g, '+').replace(/_/g, '/') + padding, 'base64');
}

function normalizePublicKeyPem(value) {
  return String(value || '').replace(/\\n/g, '\n').trim();
}

function verifyLicenseArtifact(artifact, publicKeyPem, expectedKid = null) {
  if (!artifact || typeof artifact !== 'object') return { valid: false, reason: 'invalid_artifact' };
  if (artifact.alg !== 'Ed25519') return { valid: false, reason: 'unsupported_algorithm' };
  if (!artifact.payload || typeof artifact.payload !== 'object') return { valid: false, reason: 'invalid_payload' };
  if (!artifact.payload.licenseId) return { valid: false, reason: 'invalid_payload' };
  if (artifact.payload.product && String(artifact.payload.product).toLowerCase() !== 'wachtwerk-pro') {
    return { valid: false, reason: 'wrong_product' };
  }
  if (artifact.payload.expiresAt) {
    const expiresAt = new Date(artifact.payload.expiresAt);
    if (!Number.isFinite(expiresAt.getTime())) return { valid: false, reason: 'invalid_expiry' };
  }
  if (expectedKid && artifact.kid !== expectedKid) return { valid: false, reason: 'unknown_kid' };
  const pem = normalizePublicKeyPem(publicKeyPem);
  if (!pem) return { valid: false, reason: 'public_key_missing' };
  try {
    const publicKey = crypto.createPublicKey(pem);
    if (publicKey.asymmetricKeyType !== 'ed25519') return { valid: false, reason: 'invalid_public_key' };
    const signature = fromBase64Url(artifact.signature);
    const valid = crypto.verify(
      null,
      Buffer.from(canonicalStringify(artifact.payload), 'utf8'),
      publicKey,
      signature
    );
    return valid
      ? { valid: true, payload: artifact.payload }
      : { valid: false, reason: 'invalid_signature' };
  } catch (_) {
    return { valid: false, reason: 'invalid_public_key' };
  }
}

function evaluateLicenseState(row, publicKeyPem, options = {}) {
  const now = new Date(options.now || Date.now());
  if (!row) return {
    status: 'unconfigured',
    entitled: false,
    entitlements: {},
    reason: 'license_not_activated'
  };
  if (!normalizePublicKeyPem(publicKeyPem)) return {
    status: 'unconfigured',
    entitled: false,
    entitlements: {},
    reason: 'public_key_missing'
  };
  if (row.status === 'revoked') {
    return { status: 'revoked', entitled: false, entitlements: {}, reason: 'license_revoked' };
  }

  const verification = verifyLicenseArtifact(row.artifact, publicKeyPem, row.kid || null);
  if (!verification.valid) {
    return { status: 'invalid', entitled: false, entitlements: {}, reason: verification.reason };
  }
  if (String(verification.payload.licenseId) !== String(row.license_id)) {
    return { status: 'invalid', entitled: false, entitlements: {}, reason: 'license_id_mismatch' };
  }
  if (verification.payload.product && String(verification.payload.product).toLowerCase() !== 'wachtwerk-pro') {
    return { status: 'invalid', entitled: false, entitlements: {}, reason: 'wrong_product' };
  }

  const expiresAt = verification.payload.expiresAt ? new Date(verification.payload.expiresAt) : null;
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now)) {
    return {
      status: 'expired',
      entitled: false,
      entitlements: {},
      reason: 'license_expired',
      expiresAt: expiresAt.toISOString()
    };
  }

  const entitlements = verification.payload.entitlements && typeof verification.payload.entitlements === 'object'
    ? verification.payload.entitlements
    : (row.entitlements || {});
  const lastVerified = row.last_verified_at ? new Date(row.last_verified_at) : null;
  const configuredGraceDays = Number(verification.payload.offlineGraceDays);
  const graceDays = Number.isFinite(configuredGraceDays)
    ? Math.min(30, Math.max(0, configuredGraceDays))
    : 7;
  if (lastVerified && Number.isFinite(lastVerified.getTime())) {
    const graceMs = graceDays * 24 * 60 * 60 * 1000;
    if (now - lastVerified > graceMs) {
      return {
        status: 'offline_expired',
        entitled: false,
        entitlements: {},
        reason: 'offline_grace_expired',
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        offlineGraceDays: graceDays
      };
    }
  }

  const source = options.source || row.status;
  return {
    status: source === 'offline' ? 'offline' : 'active',
    entitled: true,
    entitlements,
    reason: 'signed_license_valid',
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    offlineGraceDays: graceDays,
    lastVerifiedAt: lastVerified ? lastVerified.toISOString() : null
  };
}

function hasFeature(state, feature) {
  const value = state?.entitlements?.[feature];
  return Boolean(state?.entitled && value && value.enabled);
}

function canManageLicense(role) {
  return ['management', 'admin'].includes(String(role || ''));
}

module.exports = {
  canonicalStringify,
  normalizePublicKeyPem,
  verifyLicenseArtifact,
  evaluateLicenseState,
  hasFeature,
  canManageLicense
};
