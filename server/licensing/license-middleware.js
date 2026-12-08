'use strict';

const { evaluateStoredLicense, recordOfflineVerification } = require('./license-store');
const { hasFeature } = require('./license-verifier');

function requireLicenseFeature(feature, pool, publicKeyPem) {
  return async (req, res, next) => {
    try {
      const state = await evaluateStoredLicense(pool, publicKeyPem, { source: 'offline' });
      await recordOfflineVerification(pool, state, 'local-feature-check');
      if (!hasFeature(state, feature)) {
        return res.status(403).json({
          error: 'Lizenzfunktion nicht verfuegbar',
          licenseStatus: state.status,
          feature
        });
      }
      req.license = state;
      next();
    } catch (error) {
      next(error);
    }
  };
}

function isMutationMethod(method) {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || '').toUpperCase());
}

function isLicenseGuardExempt(req) {
  const path = String(req.originalUrl || req.url || '').split('?')[0];
  if (!isMutationMethod(req.method)) return true;
  if (/^\/api\/auth\/(login|logout|totp\/verify)$/.test(path)) return true;
  if (/^\/api\/license\/(activate|status)$/.test(path)) return true;
  return false;
}

function requireGlobalLicenseGuard(pool, publicKeyPem) {
  return async (req, res, next) => {
    if (isLicenseGuardExempt(req)) return next();
    try {
      const state = await evaluateStoredLicense(pool, publicKeyPem, { source: 'offline' });
      await recordOfflineVerification(pool, state, 'global-license-guard');
      if (!state.entitled) {
        return res.status(403).json({
          error: 'Lizenz ist nicht aktiv. Änderungen sind gesperrt.',
          licenseLocked: true,
          licenseStatus: state.status,
          licenseReason: state.reason
        });
      }
      req.license = state;
      next();
    } catch (error) {
      return res.status(503).json({
        error: 'Lizenzstatus konnte nicht geprüft werden. Änderungen bleiben gesperrt.',
        licenseLocked: true,
        licenseStatus: 'unconfigured',
        licenseReason: 'license_check_failed'
      });
    }
  };
}

module.exports = {
  requireLicenseFeature,
  requireGlobalLicenseGuard,
  isMutationMethod,
  isLicenseGuardExempt
};
