#!/usr/bin/env node
// Loads the ready test database into the fresh PostgreSQL of the portable stand. The portable binaries
// (@embedded-postgres/windows-x64) have no psql, so this uses node-postgres (`pg`), packed next to it in tools/.
//
//   node seed.js <port> <database> <file.sql> [<file.sql> ...]
//
// Creates the database if it is missing, then runs each file as one script. Dumps are plain SQL without COPY
// (pg_dump --inserts --no-owner --no-acl, rules/stand.md): COPY FROM stdin needs psql.
const fs = require('node:fs');
const path = require('node:path');

let Client;
try {
  ({ Client } = require(path.join(__dirname, 'tools', 'node_modules', 'pg')));
} catch {
  ({ Client } = require('pg'));
}

async function main() {
  const [port, database, ...files] = process.argv.slice(2);
  if (!port || !database || !files.length) throw new Error('usage: node seed.js <port> <database> <file.sql> ...');
  if (!/^[a-z_][a-z0-9_]*$/.test(database)) throw new Error('database name: lowercase latin letters, digits and _');
  const conn = { host: '127.0.0.1', port: Number(port), user: 'postgres' };
  const admin = new Client({ ...conn, database: 'postgres' });
  await admin.connect();
  const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
  if (!rowCount) await admin.query(`CREATE DATABASE ${database}`);
  await admin.end();
  const db = new Client({ ...conn, database });
  await db.connect();
  for (const f of files) {
    const sql = fs.readFileSync(f, 'utf8');
    if (/^COPY .* FROM stdin;$/m.test(sql)) throw new Error(`${f}: uses COPY; dump again with pg_dump --inserts --no-owner --no-acl`);
    try {
      await db.query(sql); // a multi-statement script runs as one simple query
    } catch (e) {
      throw new Error(`${f}: ${e.message}`);
    }
    console.log('bugless seed: loaded ' + f);
  }
  await db.end();
}

main().catch((e) => {
  console.error('bugless seed: ' + e.message);
  process.exit(1);
});
