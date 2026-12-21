import "server-only";
import type { HttpRequest, HttpResponse } from "@/lib/http/types";
import type { AuthRequest } from "@/lib/auth/session";
import { getOwnedActiveProject, type OwnedProject } from "@/services/projectAccessService";
import { param } from "@/utils/param";

export interface ProjectAuthRequest extends AuthRequest {
  project?: OwnedProject;
}

export async function requireProjectAccess(req: HttpRequest, res: HttpResponse): Promise<boolean> {
  const projectId = param(req.params.projectId ?? req.params.id);
  if (!projectId) {
    res.status(400).json({ error: "Project id required" });
    return false;
  }

  if (!req.user?.sub) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }

  const project = await getOwnedActiveProject(req.user.sub, projectId);
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return false;
  }

  req.project = project;
  return true;
}
