'use strict';

const { verifyLicenseArtifact } = require('../crypto/license-signing');

const LICENSE_FEATURES = Object.freeze({
  scheduling: 'Dienstplanung',
  employee_export: 'Mitarbeiterexport',
  reports: 'Berichte',
  mail: 'E-Mail-Versand',
  archives: 'Archiv',
  settings: 'Einstellungen'
});

function normalizeEntitlements(input) {
  if (!Array.isArray(input)) throw new Error('Entitlements muessen eine Liste sein');
  const result = {};
  for (const item of input) {
    const feature = String(item?.feature || '');
    if (!Object.hasOwn(LICENSE_FEATURES, feature)) {
      throw new Error(`Unbekannte Funktion: ${feature}`);
    }
    const limitValue = item.limitValue === null || item.limitValue === undefined
      ? null
      : Number(item.limitValue);
    if (limitValue !== null && (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 1000000)) {
      throw new Error(`Limit fuer ${feature} ist ungueltig`);
    }
    result[feature] = {
      enabled: Boolean(item.enabled),
      limitValue
    };
  }
  return result;
}

function evaluateLicenseArtifact({
  artifact,
  publicKey,
  now = new Date(),
  lastVerifiedAt = null,
  revoked = false,
  expectedKid = null
}) {
  if (revoked) {
    return { status: 'revoked', entitled: false, entitlements: {}, reason: 'license_revoked' };
  }

  const verification = verifyLicenseArtifact(artifact, publicKey, expectedKid ? { expectedKid } : {});
  if (!verification.valid) {
    return { status: 'invalid', entitled: false, entitlements: {}, reason: verification.code };
  }

  const payload = verification.payload;
  const expiresAt = payload.expiresAt ? new Date(payload.expiresAt) : null;
  const nowDate = new Date(now);
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= nowDate)) {
    return { status: 'expired', entitled: false, entitlements: {}, reason: 'license_expired' };
  }

  const entitlements = payload.entitlements && typeof payload.entitlements === 'object'
    ? payload.entitlements
    : {};
  if (lastVerifiedAt) {
    const lastVerified = new Date(lastVerifiedAt);
    if (Number.isFinite(lastVerified.getTime())) {
      const graceMs = 7 * 24 * 60 * 60 * 1000;
      if (nowDate - lastVerified > graceMs) {
        return { status: 'offline_expired', entitled: false, entitlements: {}, reason: 'offline_grace_expired' };
      }
    }
  }

  return {
    status: 'active',
    entitled: true,
    entitlements,
    reason: 'signed_license_active',
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    offlineGraceDays: payload.offlineGraceDays === 7 ? 7 : 0
  };
}

module.exports = { LICENSE_FEATURES, normalizeEntitlements, evaluateLicenseArtifact };
