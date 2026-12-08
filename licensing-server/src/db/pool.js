'use strict';

const { Pool } = require('pg');

function createPool(databaseUrl) {
  if (!databaseUrl) throw new Error('DATABASE_URL fehlt');
  return new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30000
  });
}

module.exports = { createPool };
