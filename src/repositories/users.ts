import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { revokedTokens, users } from "@/lib/db/schema";

export async function findUserByEmail(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return user ?? null;
}

export async function createUser(values: { name: string; email: string; passwordHash: string; role: string }) {
  const [user] = await db
    .insert(users)
    .values(values)
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    });
  return user;
}

export async function findPublicUserById(id: string) {
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return user ?? null;
}

export async function revokeToken(jti: string, expiresAt: Date) {
  await db.insert(revokedTokens).values({ jti, expiresAt });
}

export async function listPublicUsers() {
  return db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users);
}

export async function updateUserRole(id: string, role: string) {
  const [user] = await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
    });
  return user ?? null;
}
