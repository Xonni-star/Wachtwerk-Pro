'use strict';

const crypto = require('crypto');
const { createLicenseArtifact } = require('../crypto/license-signing');
const { normalizeEntitlements, evaluateLicenseArtifact } = require('./license-policy');
const { writeAudit } = require('../db/audit');

function cryptoPublicKey(pem) {
  return crypto.createPublicKey(pem);
}

async function createTenant(pool, { name }, audit) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2 || cleanName.length > 200) {
    throw Object.assign(new Error('Tenantname ist ungueltig'), { statusCode: 400 });
  }
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO tenants (id,name,status) VALUES ($1,$2,'aktiv')`,
    [id, cleanName]
  );
  await writeAudit(pool, {
    actor: audit.actor,
    action: 'tenant_created',
    subjectType: 'tenant',
    subjectId: id,
    detail: { name: cleanName },
    requestId: audit.requestId
  });
  return { id, name: cleanName, status: 'aktiv' };
}

async function listTenants(pool) {
  const { rows } = await pool.query(
    'SELECT id,name,status,created_at,updated_at FROM tenants ORDER BY name,id'
  );
  return rows;
}

async function createLicense(pool, config, input, audit) {
  const tenantId = String(input.tenantId || '');
  const product = String(input.product || 'wachtwerk-pro').trim();
  const edition = String(input.edition || '').trim();
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (!tenantId || !edition) {
    throw Object.assign(new Error('Tenant und Edition sind Pflichtfelder'), { statusCode: 400 });
  }
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date())) {
    throw Object.assign(new Error('Ablaufdatum ist ungueltig'), { statusCode: 400 });
  }

  let entitlements;
  try {
    entitlements = normalizeEntitlements(input.entitlements);
  } catch (error) {
    throw Object.assign(error, { statusCode: 400 });
  }

  const tenant = await pool.query('SELECT id,name,status FROM tenants WHERE id=$1', [tenantId]);
  if (!tenant.rows.length) {
    throw Object.assign(new Error('Tenant nicht gefunden'), { statusCode: 404 });
  }

  const id = crypto.randomUUID();
  const issuedAt = new Date();
  const artifact = createLicenseArtifact({
    licenseId: id,
    tenantId,
    product,
    edition,
    issuedAt,
    expiresAt,
    entitlements,
    kid: config.signingKeyId,
    privateKey: config.signingPrivateKey
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO licenses
         (id,tenant_id,product,edition,status,issued_at,expires_at,issued_by,artifact)
       VALUES ($1,$2,$3,$4,'aktiv',$5,$6,$7,$8)`,
      [id, tenantId, product, edition, issuedAt, expiresAt, audit.actor, artifact]
    );
    for (const [feature, value] of Object.entries(entitlements)) {
      await client.query(
        `INSERT INTO license_entitlements (license_id,feature,enabled,limit_value)
         VALUES ($1,$2,$3,$4)`,
        [id, feature, value.enabled, value.limitValue]
      );
    }
    await client.query(
      `INSERT INTO license_audit_log
         (actor,action,subject_type,subject_id,detail,request_id)
       VALUES ($1,'license_created','license',$2,$3,$4)`,
      [
        audit.actor,
        id,
        {
          tenantId,
          product,
          edition,
          expiresAt: expiresAt ? expiresAt.toISOString() : null,
          entitlements
        },
        audit.requestId
      ]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  return {
    id,
    tenantId,
    product,
    edition,
    status: 'aktiv',
    issuedAt,
    expiresAt,
    entitlements,
    artifact
  };
}

async function listLicenses(pool) {
  const { rows } = await pool.query(
    `SELECT l.id,l.tenant_id,t.name AS tenant_name,l.product,l.edition,l.status,
            l.issued_at,l.expires_at,l.revoked_at,l.revoke_reason,l.created_at,
            COALESCE(
              jsonb_object_agg(le.feature,
                jsonb_build_object('enabled',le.enabled,'limitValue',le.limit_value)
              ) FILTER (WHERE le.feature IS NOT NULL),
              '{}'::jsonb
            ) AS entitlements
       FROM licenses l
       JOIN tenants t ON t.id=l.tenant_id
       LEFT JOIN license_entitlements le ON le.license_id=l.id
      GROUP BY l.id,t.name
      ORDER BY l.created_at DESC,l.id`
  );
  return rows;
}

async function getLicenseArtifact(pool, id) {
  const { rows } = await pool.query(
    'SELECT id,artifact,status,expires_at,revoked_at FROM licenses WHERE id=$1',
    [id]
  );
  if (!rows.length) {
    throw Object.assign(new Error('Lizenz nicht gefunden'), { statusCode: 404 });
  }
  if (!rows[0].artifact) {
    throw Object.assign(new Error('Lizenzartefakt ist nicht vorhanden'), { statusCode: 409 });
  }
  return rows[0];
}

async function revokeLicense(pool, id, input, audit) {
  const reason = String(input.reason || '').trim();
  if (reason.length < 3 || reason.length > 500) {
    throw Object.assign(new Error('Widerrufsgrund ist ungueltig'), { statusCode: 400 });
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const license = await client.query('SELECT id,status FROM licenses WHERE id=$1 FOR UPDATE', [id]);
    if (!license.rows.length) {
      await client.query('ROLLBACK');
      throw Object.assign(new Error('Lizenz nicht gefunden'), { statusCode: 404 });
    }
    await client.query(
      `UPDATE licenses
          SET status='widerrufen',revoked_at=now(),revoke_reason=$2,updated_at=now()
        WHERE id=$1`,
      [id, reason]
    );
    await client.query(
      `UPDATE license_activations
          SET status='widerrufen',revoked_at=now(),revoke_reason=$2
        WHERE license_id=$1 AND status='aktiv'`,
      [id, reason]
    );
    await client.query(
      `INSERT INTO license_revoke_events (id,license_id,reason,actor)
       VALUES ($1,$2,$3,$4)`,
      [crypto.randomUUID(), id, reason, audit.actor]
    );
    await client.query(
      `INSERT INTO license_audit_log
         (actor,action,subject_type,subject_id,detail,request_id)
       VALUES ($1,'license_revoked','license',$2,$3,$4)`,
      [audit.actor, id, { reason }, audit.requestId]
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  return { id, status: 'widerrufen', reason };
}

async function activateLicense(pool, config, input, audit) {
  const artifact = input.artifact;
  const installationId = String(input.installationId || '').trim();
  if (!artifact || typeof artifact !== 'object') {
    throw Object.assign(new Error('Lizenzartefakt fehlt'), { statusCode: 400 });
  }
  if (installationId.length < 8 || installationId.length > 200) {
    throw Object.assign(new Error('Installations-ID ist ungueltig'), { statusCode: 400 });
  }

  const licenseId = String(artifact.payload?.licenseId || '');
  if (!licenseId) {
    throw Object.assign(new Error('Lizenz-ID fehlt im Artefakt'), { statusCode: 400 });
  }
  const publicKey = cryptoPublicKey(config.signingPublicKeyPem);
  const expected = await pool.query(
    `SELECT l.id,l.status,l.expires_at,l.revoked_at,l.artifact,t.status AS tenant_status
       FROM licenses l JOIN tenants t ON t.id=l.tenant_id
      WHERE l.id=$1`,
    [licenseId]
  );
  if (!expected.rows.length) {
    throw Object.assign(new Error('Lizenz nicht gefunden'), { statusCode: 404 });
  }
  const row = expected.rows[0];
  if (row.status !== 'aktiv' || row.revoked_at || row.tenant_status !== 'aktiv') {
    throw Object.assign(new Error('Lizenz ist nicht aktiv'), { statusCode: 409 });
  }
  if (row.expires_at && new Date(row.expires_at) <= new Date()) {
    await pool.query('UPDATE licenses SET status=\'abgelaufen\',updated_at=now() WHERE id=$1', [licenseId]);
    throw Object.assign(new Error('Lizenz ist abgelaufen'), { statusCode: 409 });
  }

  const activationId = crypto.randomUUID();
  await pool.query(
    `INSERT INTO license_activations
       (id,license_id,installation_id,status,activated_at,last_checked_at)
     VALUES ($1,$2,$3,'aktiv',now(),now())
     ON CONFLICT (license_id,installation_id) DO UPDATE
       SET status=CASE WHEN license_activations.revoked_at IS NULL THEN 'aktiv' ELSE 'widerrufen' END,
           last_checked_at=now()`,
    [activationId, licenseId, installationId]
  );
  const activation = await pool.query(
    `SELECT id,status,revoked_at FROM license_activations
      WHERE license_id=$1 AND installation_id=$2`,
    [licenseId, installationId]
  );
  if (activation.rows[0]?.status !== 'aktiv') {
    throw Object.assign(new Error('Aktivierung ist widerrufen'), { statusCode: 409 });
  }

  const evaluation = evaluateLicenseArtifact({
    artifact,
    publicKey,
    now: new Date(),
    lastVerifiedAt: new Date(),
    revoked: false,
    expectedKid: config.signingKeyId
  });
  await writeAudit(pool, {
    actor: 'activation-api',
    action: 'license_activated',
    subjectType: 'license',
    subjectId: licenseId,
    detail: {
      activationId: activation.rows[0].id,
      installationId,
      result: evaluation.status
    },
    requestId: audit.requestId
  });
  if (!evaluation.entitled) {
    throw Object.assign(new Error('Lizenz ist nicht nutzbar'), { statusCode: 409 });
  }
  return {
    licenseId,
    activationId: activation.rows[0].id,
    status: evaluation.status,
    entitlements: evaluation.entitlements,
    expiresAt: evaluation.expiresAt,
    offlineGraceDays: evaluation.offlineGraceDays
  };
}

async function statusLicense(pool, config, input, audit) {
  const licenseId = String(input.licenseId || '');
  const installationId = String(input.installationId || '');
  if (!licenseId || !installationId) {
    throw Object.assign(new Error('Lizenz- und Installations-ID sind Pflichtfelder'), { statusCode: 400 });
  }
  const result = await pool.query(
    `SELECT l.id,l.status,l.expires_at,l.revoked_at,l.artifact,
            a.status AS activation_status,a.last_checked_at,a.revoked_at AS activation_revoked_at
       FROM licenses l
       LEFT JOIN license_activations a ON a.license_id=l.id AND a.installation_id=$2
      WHERE l.id=$1`,
    [licenseId, installationId]
  );
  if (!result.rows.length) {
    throw Object.assign(new Error('Lizenz nicht gefunden'), { statusCode: 404 });
  }
  const row = result.rows[0];
  const publicKey = cryptoPublicKey(config.signingPublicKeyPem);
  const evaluation = evaluateLicenseArtifact({
    artifact: row.artifact,
    publicKey,
    now: new Date(),
    lastVerifiedAt: row.last_checked_at,
    revoked: Boolean(row.revoked_at || row.activation_revoked_at),
    expectedKid: config.signingKeyId
  });
  await writeAudit(pool, {
    actor: 'activation-api',
    action: 'license_status_checked',
    subjectType: 'license',
    subjectId: licenseId,
    detail: { installationId, result: evaluation.status },
    requestId: audit.requestId
  });
  return {
    licenseId,
    status: evaluation.status,
    entitled: evaluation.entitled,
    entitlements: evaluation.entitlements,
    expiresAt: evaluation.expiresAt,
    offlineGraceDays: evaluation.offlineGraceDays
  };
}

async function listAudit(pool) {
  const { rows } = await pool.query(
    `SELECT id,at,actor,action,subject_type,subject_id,detail,request_id
       FROM license_audit_log
      ORDER BY at DESC,id DESC
      LIMIT 500`
  );
  return rows;
}

module.exports = {
  createTenant,
  listTenants,
  createLicense,
  listLicenses,
  getLicenseArtifact,
  revokeLicense,
  activateLicense,
  statusLicense,
  listAudit
};
