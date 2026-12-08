'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createApp } = require('../src/app');

function createServer(pool, overrides = {}) {
  const privateKey = crypto.generateKeyPairSync('ed25519').privateKey;
  const publicKey = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }).toString();
  const config = {
    signingPrivateKey: privateKey,
    signingPublicKeyPem: publicKey,
    signingKeyId: 'test-key',
    activationApiToken: 'test-activation-token-at-least-32-characters',
    publicOrigin: '',
    cookieSecure: false,
    sessionHours: 8,
    ...overrides
  };
  const app = createApp({ pool, config });
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}`, config });
    });
  });
}

test('Health endpoint reports database availability', async () => {
  const pool = {
    async query(sql) {
      if (sql.includes('SELECT 1')) return { rows: [{ '?column?': 1 }] };
      throw new Error(`Unerwartete Abfrage: ${sql}`);
    }
  };
  const { server, url } = await createServer(pool);
  try {
    const response = await fetch(`${url}/api/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.offlineGraceDays, 7);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Public key endpoint exposes only active signing key metadata', async () => {
  const pool = {
    async query(sql, params) {
      if (sql.includes('FROM license_signing_keys')) {
        assert.deepEqual(params, ['test-key']);
        return {
          rows: [{
            kid: 'test-key',
            algorithm: 'Ed25519',
            public_key_pem: '-----BEGIN PUBLIC KEY-----\ntest\n-----END PUBLIC KEY-----',
            status: 'aktiv'
          }]
        };
      }
      throw new Error(`Unerwartete Abfrage: ${sql}`);
    }
  };
  const { server, url } = await createServer(pool);
  try {
    const response = await fetch(`${url}/api/v1/public-key/test-key`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.kid, 'test-key');
    assert.equal(body.algorithm, 'Ed25519');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Activation endpoint rejects missing bearer token', async () => {
  const pool = { async query() { return { rows: [] }; } };
  const { server, url } = await createServer(pool);
  try {
    const response = await fetch(`${url}/api/v1/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(response.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
