'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  fingerprint,
  isValidTransition,
  shiftContainsTime,
  summarizeEvents,
  timeRangeMinutes,
  encryptSecret,
  decryptSecret
} = require('../server/time-tracking/time-tracking-router');

test('time-tracking state machine accepts only valid transitions', () => {
  assert.equal(isValidTransition(null, 'check_in'), true);
  assert.equal(isValidTransition(null, 'check_out'), false);
  assert.equal(isValidTransition('checked_in', 'break_start'), true);
  assert.equal(isValidTransition('checked_in', 'break_end'), false);
  assert.equal(isValidTransition('checked_in', 'check_out'), true);
  assert.equal(isValidTransition('on_break', 'break_end'), true);
  assert.equal(isValidTransition('on_break', 'check_out'), true);
  assert.equal(isValidTransition('checked_out', 'check_in'), false);
});

test('time-tracking fingerprint is stable and payload-sensitive', () => {
  const payload = {
    operationId: 'op-1',
    sequenceNo: 4,
    deviceId: 'dev-1',
    tagId: 'tag-1',
    eventType: 'check_in',
    clientTime: '2026-12-08T06:00:00.000Z'
  };
  const changed = { ...payload, eventType: 'check_out' };
  assert.equal(fingerprint(payload), fingerprint({ ...payload }));
  assert.notEqual(fingerprint(payload), fingerprint(changed));
});

test('time-tracking shift matcher handles normal and overnight shifts', () => {
  const normal = { date: '2026-12-08', start_time: '06:00:00', end_time: '14:00:00' };
  assert.equal(shiftContainsTime(normal, { day: '2026-12-08', minute: 6 * 60 }), true);
  assert.equal(shiftContainsTime(normal, { day: '2026-12-08', minute: 14 * 60 }), true);
  assert.equal(shiftContainsTime(normal, { day: '2026-12-08', minute: 14 * 60 + 1 }), false);

  const overnight = { date: '2026-12-08', start_time: '22:00:00', end_time: '06:00:00' };
  assert.equal(shiftContainsTime(overnight, { day: '2026-12-08', minute: 23 * 60 }), true);
  assert.equal(shiftContainsTime(overnight, { day: '2026-12-09', minute: 5 * 60 }), true);
  assert.equal(shiftContainsTime(overnight, { day: '2026-12-09', minute: 7 * 60 }), false);
});

test('device registration secret is encrypted and can be decrypted', () => {
  const secret = 'android-registration-secret';
  const encrypted = encryptSecret(secret, 'settings-secret-for-test-only');
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSecret(encrypted, 'settings-secret-for-test-only'), secret);
  assert.equal(decryptSecret(encrypted, 'wrong-secret'), null);
});

test('time-tracking summary calculates break, worked, planned and balance minutes', () => {
  const events = [
    { employee_id: 'e1', event_type: 'check_in', effective_time: '2026-12-08T06:00:00.000Z', server_time: '2026-12-08T06:00:00.000Z', state_after: 'checked_in' },
    { employee_id: 'e1', event_type: 'break_start', effective_time: '2026-12-08T10:00:00.000Z', server_time: '2026-12-08T10:00:00.000Z', state_after: 'on_break' },
    { employee_id: 'e1', event_type: 'break_end', effective_time: '2026-12-08T10:30:00.000Z', server_time: '2026-12-08T10:30:00.000Z', state_after: 'checked_in' },
    { employee_id: 'e1', event_type: 'check_out', effective_time: '2026-12-08T14:00:00.000Z', server_time: '2026-12-08T14:00:00.000Z', state_after: 'checked_out' }
  ];
  const shifts = [{ employeeId: 'e1', date: '2026-12-08', start: '06:00', end: '14:00' }];
  const summary = summarizeEvents(events, shifts)[0];
  assert.equal(summary.breakMinutes, 30);
  assert.equal(summary.workedMinutes, 450);
  assert.equal(summary.plannedMinutes, 480);
  assert.equal(summary.balanceMinutes, -30);
  assert.equal(summary.status, 'closed');
  assert.equal(timeRangeMinutes('22:00', '06:00'), 480);
});

test('time-tracking migration is additive and defines core tables', () => {
  const migrationPath = path.join(__dirname, '..', 'db', 'migrations', '003_time_tracking_core.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.doesNotMatch(sql, /\b(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE\s+FROM)\b/i);
  for (const table of [
    'time_tracking_devices',
    'time_tracking_tags',
    'time_tracking_tag_challenges',
    'time_tracking_events',
    'time_tracking_event_corrections',
    'time_tracking_sync_receipts'
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`, 'i'));
  }
});

test('time-account migration is additive and defines account tables', () => {
  const migrationPath = path.join(__dirname, '..', 'db', 'migrations', '004_time_tracking_accounts.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert.doesNotMatch(sql, /\b(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE\s+FROM)\b/i);
  assert.doesNotMatch(sql, /\bNOT\s+NOT\b/i);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS effective_time TIMESTAMPTZ/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS time_tracking_time_accounts/i);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS time_tracking_time_account_entries/i);
});

test('employee event API requires a registered device token and cannot use browser-only manual state', () => {
  const routerPath = path.join(__dirname, '..', 'server', 'time-tracking', 'time-tracking-router.js');
  const source = fs.readFileSync(routerPath, 'utf8');
  assert.match(source, /device_token_required/);
  assert.match(source, /Gerätefreischaltung erforderlich/);
  assert.doesNotMatch(source, /state_after\s*=\s*req\.body/i);
});
