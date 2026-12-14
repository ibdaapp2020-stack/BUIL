import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { db } from './index';
import { users, engineeringRules } from './schema';

async function seed() {
  const rulesPath = path.join(__dirname, '../config/engineering_rules/SI.json');
  const jsonConfig = JSON.parse(fs.readFileSync(rulesPath, 'utf-8'));

  await db.insert(engineeringRules).values({ code: 'SI', jsonConfig });

  const adminHash = await bcrypt.hash('Admin@123', 12);
  const userHash = await bcrypt.hash('P@ssw0rd', 12);

  try {
    await db.insert(users).values([
      { name: 'Admin', email: 'admin@kammut.ai', passwordHash: adminHash, role: 'admin' },
      { name: 'Test User', email: 'u@test.com', passwordHash: userHash, role: 'user' },
    ]);
  } catch {
    console.log('Users may already exist — skipping');
  }

  console.log('Seed complete');
  console.log('  admin@kammut.ai / Admin@123');
  console.log('  u@test.com / P@ssw0rd');
  process.exit(0);
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
