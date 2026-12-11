'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

test('application has no license server configuration or activation endpoints', () => {
  const sources = [
    'server/index.js',
    'server/time-tracking/time-tracking-router.js',
    'public/main-app.js',
    'public/login.js',
    'server/views/app.html',
    '.env.example',
    '.env.production.example',
    'docker-compose.yml'
  ].map(read);
  const combined = sources.join('\n');

  assert.doesNotMatch(combined, /LICENSE_SERVER_URL|LICENSE_SERVER_ACTIVATION_TOKEN|LICENSE_PUBLIC_KEY_PEM|LICENSE_INSTALLATION_ID/i);
  assert.doesNotMatch(combined, /\/api\/license\//i);
  assert.doesNotMatch(combined, /requireLicenseFeature|requireGlobalLicenseGuard|evaluateStoredLicense/i);
  assert.doesNotMatch(combined, /licenseLocked|canManageLicense|nav-license-only/i);
});

test('master data and time tracking mutations do not depend on license data', () => {
  const index = read('server/index.js');
  const timeTracking = read('server/time-tracking/time-tracking-router.js');

  assert.match(index, /app\.patch\('\/api\/state', requireSession\(true\), requireCsrf, requireSameOrigin/);
  assert.match(index, /app\.post\('\/api\/requests\/:id\/decision', requireSession\(true\), requireCsrf, requireSameOrigin/);
  assert.match(index, /app\.post\('\/api\/mail\/matrices', requireSession\(true\), requireCsrf, requireSameOrigin/);
  assert.match(timeTracking, /const mutationAccess = \[requireSession\(true\), requireCsrf, requireSameOrigin\]/);
  assert.doesNotMatch(timeTracking, /license|entitlement|requireLicense/i);
});

test('Android app contains no license navigation or license server URL', () => {
  const files = [
    'android/README.md',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/wachtwerk/timetracking/MainActivity.kt',
    'android/app/src/main/java/com/wachtwerk/timetracking/api/TimeTrackingApi.kt'
  ].map(read).join('\n');

  assert.doesNotMatch(files, /lizenz|license|entitlement|LICENSE_SERVER/i);
  assert.doesNotMatch(files, /\/api\/license\//i);
});

test('historical license migration remains additive and license tables stay untouched', () => {
  const migration = read('db/migrations/002_license_integration.sql');
  assert.doesNotMatch(migration, /\b(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE\s+FROM)\b/i);
  for (const table of ['license_local_state', 'license_installations', 'license_verifications']) {
    assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`, 'i'));
  }
});
