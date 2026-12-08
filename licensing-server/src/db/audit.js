'use strict';

async function writeAudit(pool, {
  actor = 'system',
  action,
  subjectType = null,
  subjectId = null,
  detail = {},
  requestId = null
}) {
  if (!action) throw new Error('Auditaktion fehlt');
  await pool.query(
    `INSERT INTO license_audit_log
       (actor, action, subject_type, subject_id, detail, request_id)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [actor, action, subjectType, subjectId, detail, requestId]
  );
}

module.exports = { writeAudit };
