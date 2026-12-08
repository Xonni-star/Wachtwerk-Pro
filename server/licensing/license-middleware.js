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

module.exports = { requireLicenseFeature };
