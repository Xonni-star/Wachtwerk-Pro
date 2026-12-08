'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { listMigrations } = require('../src/db/migrate');

test('Initialmigration ist versioniert und enthält keine Demodaten', () => {
  const migrations = listMigrations(path.join(__dirname, '..', 'migrations'));
  assert.equal(migrations.length, 1);
  assert.equal(migrations[0].version, '0001_initial');

  const sql = migrations[0].sql;
  for (const table of [
    'tenants',
    'licenses',
    'license_entitlements',
    'license_activations',
    'license_signing_keys',
    'license_revoke_events',
    'license_audit_log',
    'license_admin_users',
    'license_admin_sessions'
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`, 'i'));
  }
  assert.doesNotMatch(sql, /\bINSERT\s+INTO\b/i);
});
