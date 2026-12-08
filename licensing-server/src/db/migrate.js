'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function listMigrations(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .filter((name) => /^\d+.*\.sql$/.test(name))
    .sort((a, b) => a.localeCompare(b, 'de'))
    .map((name) => {
      const filePath = path.join(directory, name);
      const sql = fs.readFileSync(filePath, 'utf8');
      return {
        version: name.replace(/\.sql$/, ''),
        checksum: crypto.createHash('sha256').update(sql).digest('hex'),
        sql
      };
    });
}

async function migrate(pool, directory) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  for (const migration of listMigrations(directory)) {
    const result = await pool.query(
      'SELECT checksum FROM schema_migrations WHERE version = $1',
      [migration.version]
    );
    if (result.rows.length) {
      if (result.rows[0].checksum !== migration.checksum) {
        throw new Error(`Migration ${migration.version} wurde nach Anwendung verändert`);
      }
      continue;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(migration.sql);
      await client.query(
        'INSERT INTO schema_migrations (version, checksum) VALUES ($1,$2)',
        [migration.version, migration.checksum]
      );
      await client.query('COMMIT');
      console.log(`Migration angewendet: ${migration.version}`);
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  }

  return listMigrations(directory).length;
}

module.exports = { listMigrations, migrate };
