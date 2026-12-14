import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { eq } from 'drizzle-orm';
import { config } from '../config';
import { db } from '../db';
import { users, revokedTokens } from '../db/schema';
import type { AuthRequest } from '../middlewares/auth';
import type { Response } from 'express';

export async function register(req: AuthRequest, res: Response) {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email, password required' });
  }

  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash, role: 'user' })
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    });

  const token = signToken(user.id, user.email, user.role);
  return res.status(201).json({ user, token });
}

export async function login(req: AuthRequest, res: Response) {
  const { email, password } = req.body;
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const token = signToken(user.id, user.email, user.role);
  return res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    token,
  });
}

export async function me(req: AuthRequest, res: Response) {
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, req.user!.sub))
    .limit(1);
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json(user);
}

export async function logout(req: AuthRequest, res: Response) {
  const payload = req.user!;
  const decoded = jwt.decode(req.headers.authorization!.slice(7)) as { exp?: number };
  await db.insert(revokedTokens).values({
    jti: payload.jti,
    expiresAt: new Date((decoded.exp ?? 0) * 1000),
  });
  return res.json({ ok: true });
}

function signToken(sub: string, email: string, role: string): string {
  const jti = uuidv4();
  return jwt.sign({ sub, email, role, jti }, config.jwtSecret, { expiresIn: '7d' });
}
