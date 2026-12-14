import type { NextFunction, Response } from 'express';
import type { AuthRequest } from './auth';
import { getOwnedActiveProject, type OwnedProject } from '../services/projectAccessService';
import { param } from '../utils/param';

export interface ProjectAuthRequest extends AuthRequest {
  project?: OwnedProject;
}

export async function projectAccessMiddleware(
  req: ProjectAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const projectId = param(req.params.projectId ?? req.params.id);
  if (!projectId) {
    res.status(400).json({ error: 'Project id required' });
    return;
  }

  if (!req.user?.sub) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const project = await getOwnedActiveProject(req.user.sub, projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  req.project = project;
  next();
}
