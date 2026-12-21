import "server-only";
import fs from "fs/promises";
import type { AuthRequest } from "@/lib/auth/session";
import type { HttpResponse } from "@/lib/http/types";
import { param } from "@/utils/param";
import { listPublicUsers, updateUserRole } from "@/repositories/users";
import { listEngineeringRuleSummaries, upsertEngineeringRules } from "@/repositories/engineering-rules";

export async function listUsers(_req: AuthRequest, res: HttpResponse) {
  const rows = await listPublicUsers();
  return res.json({ users: rows });
}

export async function updateUser(req: AuthRequest, res: HttpResponse) {
  const { role } = req.body;
  const user = await updateUserRole(param(req.params.id), role);
  if (!user) return res.status(404).json({ error: "User not found" });
  return res.json({ user });
}

export async function uploadEngineeringRules(req: AuthRequest, res: HttpResponse) {
  const { code } = req.body;
  const file = req.file;
  if (!code || !file) return res.status(400).json({ error: "code and JSON file required" });

  const content = await fs.readFile(file.path, "utf-8");
  const jsonConfig = JSON.parse(content);
  await upsertEngineeringRules(code, jsonConfig);

  return res.json({ ok: true, code });
}

export async function listEngineeringRules(_req: AuthRequest, res: HttpResponse) {
  const rows = await listEngineeringRuleSummaries();
  return res.json({ rules: rows });
}
