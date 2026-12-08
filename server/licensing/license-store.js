'use strict';

const crypto = require('crypto');
const { evaluateLicenseState } = require('./license-verifier');

async function getOrCreateInstallationId(pool, env = process.env) {
  const existing = await pool.query(
    'SELECT installation_id FROM license_local_state WHERE id=1'
  );
  if (existing.rows.length) return existing.rows[0].installation_id;

  const installationId = String(env.LICENSE_INSTALLATION_ID || '').trim() || crypto.randomUUID();
  await pool.query(
    `INSERT INTO license_local_state (id,installation_id,updated_at)
     VALUES (1,$1,now())
     ON CONFLICT (id) DO UPDATE
       SET updated_at=now()`,
    [installationId]
  );
  return installationId;
}

async function loadStoredLicense(pool) {
  const { rows } = await pool.query(
    `SELECT id,license_id,tenant_id,kid,artifact,status,entitlements,
            expires_at,last_verified_at,created_at,updated_at
       FROM license_installations
      ORDER BY updated_at DESC
      LIMIT 1`
  );
  return rows[0] || null;
}

async function evaluateStoredLicense(pool, publicKeyPem, options = {}) {
  const row = await loadStoredLicense(pool);
  return evaluateLicenseState(row, publicKeyPem, options);
}

async function saveActivation(pool, activation, artifact, publicKeyId, env = process.env) {
  const payload = artifact?.payload || {};
  const entitlements = payload.entitlements && typeof payload.entitlements === 'object'
    ? payload.entitlements
    : {};
  const expiresAt = payload.expiresAt ? new Date(payload.expiresAt) : null;
  const installationId = await getOrCreateInstallationId(pool, env);
  await pool.query(
    `INSERT INTO license_installations
       (id,license_id,tenant_id,kid,artifact,status,entitlements,expires_at,last_verified_at,created_at,updated_at)
     VALUES ($1,$2,$3,$4,$5,'active',$6,$7,now(),now(),now())
     ON CONFLICT (id) DO UPDATE
       SET license_id=EXCLUDED.license_id,
           tenant_id=EXCLUDED.tenant_id,
           kid=EXCLUDED.kid,
           artifact=EXCLUDED.artifact,
           status='active',
           entitlements=EXCLUDED.entitlements,
           expires_at=EXCLUDED.expires_at,
           last_verified_at=now(),
           updated_at=now()`,
    [
      installationId,
      payload.licenseId || activation.licenseId,
      payload.tenantId || null,
      artifact.kid || publicKeyId,
      artifact,
      entitlements,
      expiresAt
    ]
  );
  await pool.query(
    `INSERT INTO license_verifications
       (installation_id,license_id,source,status,reason,entitlements)
     VALUES ($1,$2,'license-server','active','signed_license_active',$3)`,
    [installationId, payload.licenseId || activation.licenseId, entitlements]
  );
  return loadStoredLicense(pool);
}

async function recordOfflineVerification(pool, state, source = 'offline') {
  const row = await loadStoredLicense(pool);
  await pool.query(
    `INSERT INTO license_verifications
       (installation_id,license_id,source,status,reason,entitlements)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [
      row?.id || null,
      row?.license_id || null,
      source,
      state.status,
      state.reason,
      state.entitlements || {}
    ]
  );
}

async function markLicenseVerified(pool, row, state, source = 'license-server') {
  if (!row) return;
  await pool.query(
    `UPDATE license_installations
        SET status=$2,entitlements=$3,last_verified_at=now(),updated_at=now()
      WHERE id=$1`,
    [row.id, state.status, state.entitlements || {}]
  );
  await pool.query(
    `INSERT INTO license_verifications
       (installation_id,license_id,source,status,reason,entitlements)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [row.id, row.license_id, source, state.status, state.reason, state.entitlements || {}]
  );
}

module.exports = {
  getOrCreateInstallationId,
  loadStoredLicense,
  evaluateStoredLicense,
  saveActivation,
  recordOfflineVerification,
  markLicenseVerified
};
