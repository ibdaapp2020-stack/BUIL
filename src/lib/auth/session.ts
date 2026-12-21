import "server-only";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { config } from "@/lib/config";
import { db } from "@/lib/db";
import { revokedTokens } from "@/lib/db/schema";
import type { HttpRequest, HttpResponse } from "@/lib/http/types";
import type { JwtPayload } from "@/types/server";

export type AuthRequest = HttpRequest;

export async function authenticate(req: HttpRequest, res: HttpResponse): Promise<boolean> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, config.jwtSecret) as JwtPayload;
    const [revoked] = await db
      .select()
      .from(revokedTokens)
      .where(eq(revokedTokens.jti, payload.jti))
      .limit(1);
    if (revoked) {
      res.status(401).json({ error: "Token revoked" });
      return false;
    }
    req.user = payload;
    return true;
  } catch {
    res.status(401).json({ error: "Invalid token" });
    return false;
  }
}

export function requireAdmin(req: HttpRequest, res: HttpResponse): boolean {
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return false;
  }
  return true;
}
