import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const target = path.join(root, '.env.local');
const previous = path.join(root, 'backend', '.env');

if (fs.existsSync(target)) {
  console.log('local env already present');
  process.exit(0);
}

if (fs.existsSync(previous)) {
  fs.copyFileSync(previous, target);
  console.log('local env copied for the Next.js app');
  process.exit(0);
}

const secret = crypto.randomBytes(32).toString('hex');
const body = [
  'DATABASE_URL=postgresql://kammut:kammut@127.0.0.1:5469/kammut_utf8',
  'REDIS_URL=redis://127.0.0.1:6369',
  `JWT_SECRET=${secret}`,
  'CLAUDE_API_KEY=',
  'VISION_TEST_MODE=true',
  'NODE_ENV=development',
  'PORT=4000',
  'CORS_ORIGIN=http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:3010,http://localhost:3010',
  'UPLOADS_DIR=./uploads',
  'WORKER=true',
  'RUN_WORKERS=true',
  '',
].join('\n');

fs.writeFileSync(target, body, { encoding: 'utf8' });
console.log('local env created for port 5469');
