import "server-only";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { config } from "@/lib/config";
import type { AuthRequest } from "@/lib/auth/session";
import type { HttpResponse } from "@/lib/http/types";
import { createUser, findPublicUserById, findUserByEmail, revokeToken } from "@/repositories/users";

export async function register(req: AuthRequest, res: HttpResponse) {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email, password required" });
  }

  const existing = await findUserByEmail(email);
  if (existing) return res.status(409).json({ error: "Email already registered" });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await createUser({ name, email, passwordHash, role: "user" });

  const token = signToken(user.id, user.email, user.role);
  return res.status(201).json({ user, token });
}

export async function login(req: AuthRequest, res: HttpResponse) {
  const { email, password } = req.body;
  const user = await findUserByEmail(email);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = signToken(user.id, user.email, user.role);
  return res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    token,
  });
}

export async function me(req: AuthRequest, res: HttpResponse) {
  const user = await findPublicUserById(req.user!.sub);
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json(user);
}

export async function logout(req: AuthRequest, res: HttpResponse) {
  const payload = req.user!;
  const decoded = jwt.decode(req.headers.authorization!.slice(7)) as { exp?: number };
  await revokeToken(payload.jti, new Date((decoded.exp ?? 0) * 1000));
  return res.json({ ok: true });
}

function signToken(sub: string, email: string, role: string): string {
  const jti = uuidv4();
  return jwt.sign({ sub, email, role, jti }, config.jwtSecret, { expiresIn: "7d" });
}
