import fs from 'fs';
import net from 'net';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import redisPkg from 'redis-memory-server';

const RedisMemoryServer = redisPkg.RedisMemoryServer ?? redisPkg.default ?? redisPkg;

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const databaseDir = path.join(root, '.local', 'pgdata');
fs.mkdirSync(databaseDir, { recursive: true });

const postgres = new EmbeddedPostgres({
  databaseDir,
  port: 5469,
  user: 'kammut',
  password: 'kammut',
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C', '--lc-messages=C'],
  onLog: (message) => process.stdout.write(`[postgres] ${message}`),
  onError: (message) => process.stderr.write(`[postgres] ${message}\n`),
});

if (!fs.existsSync(path.join(databaseDir, 'PG_VERSION'))) {
  await postgres.initialise();
}
await postgres.start();
try {
  await postgres.createDatabase('kammut');
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!/already exists/i.test(message)) throw error;
}
const admin = new pg.Client({
  host: '127.0.0.1',
  port: 5469,
  user: 'kammut',
  password: 'kammut',
  database: 'kammut',
});
await admin.connect();
const utf8 = await admin.query(`SELECT 1 FROM pg_database WHERE datname = 'kammut_utf8'`);
if (utf8.rowCount === 0) {
  await admin.query(`CREATE DATABASE kammut_utf8 WITH ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' TEMPLATE template0`);
}
await admin.end();

const redisBinaryDir = path.join(root, 'node_modules', '.cache', 'redis-memory-server', 'redis-binaries', 'stable');
if (!fs.existsSync(path.join(redisBinaryDir, 'memurai.exe'))) {
  const downloader = await RedisMemoryServer.create({ instance: { ip: '127.0.0.1', port: 6369 } });
  await downloader.stop();
}
const redis = spawn(path.join(redisBinaryDir, 'memurai.exe'), [
  '--port', '6369',
  '--bind', '127.0.0.1',
  '--protected-mode', 'no',
  '--appendonly', 'no',
  '--dir', path.join(root, '.local'),
  '--logfile', path.join(root, '.local', 'redis.log'),
], { cwd: redisBinaryDir, stdio: 'ignore' });
await new Promise((resolve, reject) => {
  const started = Date.now();
  const tick = () => {
    const socket = net.connect(6369, '127.0.0.1');
    socket.once('connect', () => {
      socket.end();
      resolve();
    });
    socket.once('error', () => {
      if (Date.now() - started > 15000) reject(new Error('Redis did not accept connections on 6369'));
      else setTimeout(tick, 200);
    });
  };
  tick();
});
console.log('local engines ready on 127.0.0.1:5469 and 127.0.0.1:6369');

await new Promise(() => {
  process.on('SIGINT', async () => {
    redis.kill();
    await postgres.stop();
    process.exit(0);
  });
});
