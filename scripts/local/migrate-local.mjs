import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import pg from 'pg';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(root, '.env.local') });
dotenv.config({ path: path.join(root, '.env') });

const url = process.env.DATABASE_URL ?? '';
let parsed;
try {
  parsed = new URL(url);
} catch {
  console.error('DATABASE_URL is missing or invalid');
  process.exit(1);
}

if (!['127.0.0.1', 'localhost'].includes(parsed.hostname) || parsed.port !== '5469') {
  console.error('Refusing migration: DATABASE_URL must target 127.0.0.1 or localhost on port 5469');
  process.exit(1);
}

const files = ['0000_init.sql', '0001_project_soft_delete.sql', '0002_boq_item_key.sql'];
const client = new pg.Client({ connectionString: url });
await client.connect();

await client.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`);

for (const filename of files) {
  const existing = await client.query('SELECT filename FROM schema_migrations WHERE filename = $1', [filename]);
  if (existing.rowCount) {
    console.log(`already applied ${filename}`);
    continue;
  }
  const sql = fs.readFileSync(path.join(root, 'migrations', filename), 'utf8');
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
    await client.query('COMMIT');
    console.log(`applied ${filename}`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`failed ${filename}`);
    console.error(error instanceof Error ? error.message : error);
    await client.end();
    process.exit(1);
  }
}

await client.end();
console.log('migrations complete');
