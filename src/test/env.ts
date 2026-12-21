import { randomBytes } from 'crypto';

Object.assign(process.env, { NODE_ENV: "test" });
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
}
