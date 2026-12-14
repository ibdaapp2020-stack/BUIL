import fs from 'fs/promises';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users, engineeringRules } from '../db/schema';
import type { AuthRequest } from '../middlewares/auth';
import type { Response } from 'express';
import { param } from '../utils/param';

export async function listUsers(_req: AuthRequest, res: Response) {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users);
  return res.json({ users: rows });
}

export async function updateUser(req: AuthRequest, res: Response) {
  const { role } = req.body;
  const [user] = await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, param(req.params.id)))
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
    });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ user });
}

export async function uploadEngineeringRules(req: AuthRequest, res: Response) {
  const { code } = req.body;
  const file = req.file;
  if (!code || !file) return res.status(400).json({ error: 'code and JSON file required' });

  const content = await fs.readFile(file.path, 'utf-8');
  const jsonConfig = JSON.parse(content);

  const [existing] = await db.select().from(engineeringRules).where(eq(engineeringRules.code, code)).limit(1);
  if (existing) {
    await db.update(engineeringRules).set({ jsonConfig }).where(eq(engineeringRules.code, code));
  } else {
    await db.insert(engineeringRules).values({ code, jsonConfig });
  }

  return res.json({ ok: true, code });
}

export async function listEngineeringRules(_req: AuthRequest, res: Response) {
  const rows = await db.select({ id: engineeringRules.id, code: engineeringRules.code, createdAt: engineeringRules.createdAt }).from(engineeringRules);
  return res.json({ rules: rows });
}
