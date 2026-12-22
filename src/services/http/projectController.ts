import "server-only";
import { files } from "@/lib/db/schema";
import { dispatchExportJob } from "@/services/jobDispatcher";
import {
  findProjectFile,
  insertProject,
  insertProjectFile,
  listActiveProjects,
  listProjectFiles,
  listProjectPlans,
  updateActiveProject,
} from "@/repositories/projects";
import { findJob, findJobs, insertJob, updateJob } from "@/repositories/jobs";
import { updateBoqPrices as persistBoqPrices } from "@/repositories/boq";
import { dispatchVisionJob, dispatchCalcJob } from "@/services/jobDispatcher";
import { listPlanElements, listPlanRooms, updateRoomRecord, confirmElement, batchConfirmElements } from "@/services/validationService";
import { getBoqRows, generatePdf, generateExcel } from "@/services/reportingService";
import { listProjectCalculations } from "@/services/calculationService";
import { softDeleteOwnedProject, getOwnedActiveProject } from "@/services/projectAccessService";
import { resolveBoqLang } from "@/lib/calculations/boqI18n";
import {
  assessProjectAccuracy,
  buildItemAccuracyContext,
  localizeAccuracyReasons,
} from "@/services/accuracyService";
import { buildItemAccuracy } from "@/services/itemAccuracy";
import { runVisionJobById } from "@/workers/visionWorker";
import type { ProjectAuthRequest } from "@/lib/auth/project-access";
import type { HttpResponse } from '@/lib/http/types';
import { param } from "@/utils/param";
import { detectFileType, resolveUploadMime } from "@/utils/helpers";
import { config } from "@/lib/config";
import { publicJobResult, resolveUploadFile } from "@/services/uploadAccess";

function publicStoredFile(projectId: string, file: typeof files.$inferSelect) {
  const rest = { ...file };
  delete (rest as { path?: string }).path;
  return {
    ...rest,
    contentUrl: `/api/projects/${projectId}/files/${file.id}/content`,
  };
}

function langFromRequest(req: ProjectAuthRequest) {
  return resolveBoqLang({
    queryLang: typeof req.query.lang === 'string' ? req.query.lang : null,
    acceptLanguage: req.header('accept-language'),
    projectLang: req.project?.language,
  });
}

export async function createProject(req: ProjectAuthRequest, res: HttpResponse) {
  const { title, address, language } = req.body;
  const project = await insertProject({
    userId: req.user!.sub,
    title: title ?? 'פרויקט חדש',
    address,
    language: language ?? 'he',
  });
  return res.status(201).json({ project });
}

export async function listProjects(req: ProjectAuthRequest, res: HttpResponse) {
  const rows = await listActiveProjects(req.user!.sub);
  return res.json({ projects: rows });
}

export async function getProject(req: ProjectAuthRequest, res: HttpResponse) {
  const id = param(req.params.id);
  if (!req.project) return res.status(404).json({ error: 'Not found' });

  const projectFiles = await listProjectFiles(id);
  const projectPlans = await listProjectPlans(id);
  return res.json({
    project: req.project,
    files: projectFiles.map((file) => publicStoredFile(id, file)),
    plans: projectPlans,
  });
}

export async function updateProject(req: ProjectAuthRequest, res: HttpResponse) {
  const id = param(req.params.id);
  const { title, address } = req.body as { title?: string; address?: string };

  if (!title?.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  if (!req.project) return res.status(404).json({ error: 'Not found' });

  const project = await updateActiveProject(id, {
    title: title.trim().slice(0, 500),
    ...(address !== undefined ? { address: address?.trim() || null } : {}),
    updatedAt: new Date(),
  });

  if (!project) return res.status(404).json({ error: 'Not found' });
  return res.json({ project });
}

export async function deleteProject(req: ProjectAuthRequest, res: HttpResponse) {
  const id = param(req.params.id);
  const deleted = await softDeleteOwnedProject(req.user!.sub, id);
  if (!deleted) return res.status(404).json({ error: 'Not found' });
  return res.json({ ok: true, deletedAt: deleted.deletedAt });
}

export async function listFiles(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const rows = await listProjectFiles(projectId);
  return res.json({
    files: rows.map((file) => publicStoredFile(projectId, file)),
  });
}

export async function downloadProjectFile(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const fileId = param(req.params.fileId);
  const file = await findProjectFile(projectId, fileId);
  if (!file) return res.status(404).json({ error: 'File not found' });

  const resolved = resolveUploadFile({
    uploadsDir: config.uploadsDir,
    storedPath: file.path,
    maxBytes: config.maxUploadSizeMb * 1024 * 1024,
  });
  if ('error' in resolved) {
    const status = resolved.error === 'SIZE' ? 413 : resolved.error === 'TYPE' ? 415 : 404;
    return res.status(status).json({ error: 'File is not available' });
  }
  res.setHeader('Content-Type', file.mime || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(resolved.absolutePath, file.originalName);
}

export async function getJob(req: ProjectAuthRequest, res: HttpResponse) {
  const job = await findJob(param(req.params.jobId));
  if (!job) return res.status(404).json({ error: 'Job not found' });
  const owned = await getOwnedActiveProject(req.user!.sub, job.projectId);
  if (!owned) return res.status(404).json({ error: 'Job not found' });
  return res.json({
    id: job.id,
    status: job.status,
    progress: job.progress,
    result: publicJobResult(job.resultPath),
    error: job.error,
  });
}

/** Batch job status — one request for up to 16 upload jobs (avoids poll spam). */
export async function getJobsBatch(req: ProjectAuthRequest, res: HttpResponse) {
  const raw = String(req.query.ids ?? '');
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  if (ids.length === 0) {
    return res.status(400).json({ error: 'ids query param required (comma-separated)' });
  }

  const rows = await findJobs(ids);
  // Only return jobs the caller can access (same owner via project)
  const userId = req.user!.sub;
  const allowed: typeof rows = [];
  for (const job of rows) {
    const project = await getOwnedActiveProject(userId, job.projectId);
    if (project) allowed.push(job);
  }

  return res.json({
    jobs: allowed.map((job) => ({
      id: job.id,
      status: job.status,
      progress: job.progress,
      result: publicJobResult(job.resultPath),
      error: job.error,
    })),
  });
}

export async function listElements(req: ProjectAuthRequest, res: HttpResponse) {
  const els = await listPlanElements(param(req.params.planId));
  return res.json({ elements: els });
}

export async function listRooms(req: ProjectAuthRequest, res: HttpResponse) {
  const rows = await listPlanRooms(param(req.params.planId));
  return res.json({ rooms: rows });
}

export async function updateRoom(req: ProjectAuthRequest, res: HttpResponse) {
  const body = req.body as {
    name?: string;
    areaM2?: number;
    wallAreaM2?: number;
    ceilingAreaM2?: number;
    openingsAreaM2?: number;
    doorCount?: number;
    windowCount?: number;
    floorNo?: number;
    isBathroom?: boolean;
    isExternal?: boolean;
    isMamad?: boolean;
    isKitchen?: boolean;
    isStorage?: boolean;
    isHall?: boolean;
  };
  if (body.name !== undefined && !body.name.trim()) return res.status(400).json({ error: 'Name required' });
  const room = await updateRoomRecord(param(req.params.roomId), body);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  return res.json({ room });
}

export async function confirmElementHandler(req: ProjectAuthRequest, res: HttpResponse) {
  const { action, corrected_dimensions } = req.body;
  const result = await confirmElement(
    param(req.params.elementId),
    req.user!.sub,
    action ?? 'accept',
    corrected_dimensions
  );
  return res.json(result);
}

export async function batchConfirmHandler(req: ProjectAuthRequest, res: HttpResponse) {
  const { elementIds } = req.body;
  const result = await batchConfirmElements(elementIds ?? [], req.user!.sub);
  return res.json(result);
}

export async function runCalc(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const job = await insertJob({ projectId, type: 'calc', status: 'queued' });
  await dispatchCalcJob({ jobId: job.id, projectId });
  return res.status(202).json({ jobId: job.id, jobStatus: 'queued' });
}

export async function listCalculations(req: ProjectAuthRequest, res: HttpResponse) {
  const rows = await listProjectCalculations(param(req.params.projectId));
  return res.json({ calculations: rows });
}

export async function getBoq(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const rows = await getBoqRows(projectId, lang);
  const breakdown = await listProjectCalculations(projectId, lang);
  const roomCount = new Set(breakdown.map((b) => b.roomId).filter(Boolean)).size;
  const accuracy = await assessProjectAccuracy(projectId);
  const itemCtx = await buildItemAccuracyContext(projectId, lang === 'en' ? 'en' : 'he');
  const boq = rows.map((r) => ({
    ...r,
    accuracy: buildItemAccuracy(r.itemKey, itemCtx),
  }));
  return res.json({
    boq,
    breakdown,
    roomCount,
    language: lang,
    accuracy: {
      score: accuracy.score,
      level: accuracy.level,
      avgElementConfidence: accuracy.avgElementConfidence,
      roomCount: accuracy.roomCount,
      doorCount: accuracy.doorCount,
      windowCount: accuracy.windowCount,
      columnCount: accuracy.columnCount,
      lowConfidenceCount: accuracy.lowConfidenceCount,
      contingencyPercent: accuracy.contingencyPercent,
      reasons: localizeAccuracyReasons(accuracy, lang === 'en' ? 'en' : 'he'),
    },
  });
}

export async function exportPdf(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const filePath = await generatePdf(projectId, lang);
  res.setHeader('Content-Type', 'application/pdf');
  return res.download(filePath, `boq-${projectId}.pdf`);
}

export async function exportExcel(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const filePath = await generateExcel(projectId, lang);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  return res.download(filePath, `boq-${projectId}.xlsx`);
}

export async function sendWhatsapp(req: ProjectAuthRequest, res: HttpResponse) {
  const { exportType } = req.body;
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const job = await insertJob({
    projectId,
    type: 'report',
    status: 'queued',
  });
  const format = exportType === 'excel' ? 'excel' : 'pdf';
  await dispatchExportJob({ jobId: job.id, projectId, format, lang });
  return res.json({
    shareLink: `/api/jobs/${job.id}`,
    message: 'MVP: poll job status then download result_path',
  });
}

export async function runVisionInternal(req: ProjectAuthRequest, res: HttpResponse) {
  await runVisionJobById(req.body.jobId);
  return res.json({ ok: true });
}

export async function createUploadJob(projectId: string, fileId: string) {
  const job = await insertJob({ projectId, fileId, type: 'vision', status: 'queued', progress: 0 });
  await dispatchVisionJob({ jobId: job.id, fileId, projectId });
  return job;
}

export async function uploadBatch(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const uploaded = req.files;
  if (!uploaded?.length) return res.status(400).json({ error: 'No files uploaded' });

  const fileRows = await Promise.all(
    uploaded.map(async (f) => {
      return insertProjectFile({
        projectId,
        filename: f.filename,
        originalName: f.originalname,
        mime: resolveUploadMime(f.mimetype, f.originalname),
        size: f.size,
        path: f.path,
        fileType: detectFileType(f.mimetype, f.originalname),
      });
    })
  );

  const jobs = await Promise.all(fileRows.map((fileRow) => createUploadJob(projectId, fileRow.id)));

  const results = jobs.map((job, i) => ({
    jobId: job.id,
    fileName: uploaded[i].originalname,
    jobStatus: job.status,
  }));

  return res.status(202).json({ jobs: results, count: results.length });
}

/** Re-queue a failed vision job for the same uploaded file (no re-upload). */
export async function retryVisionJob(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const jobId = param(req.params.jobId);

  const job = await findJob(jobId);
  if (!job || job.projectId !== projectId) {
    return res.status(404).json({ error: 'Job not found' });
  }
  if (job.type !== 'vision') {
    return res.status(400).json({ error: 'Only vision jobs can be retried' });
  }
  if (!job.fileId) {
    return res.status(400).json({ error: 'Job has no file to retry' });
  }
  if (job.status !== 'failed') {
    return res.status(409).json({
      error: job.status === 'done' ? 'Job already completed' : 'Job is still running',
      status: job.status,
    });
  }

  await updateJob(jobId, {
    status: 'queued',
    progress: 0,
    error: null,
    resultPath: null,
    updatedAt: new Date(),
  });

  await dispatchVisionJob({ jobId: job.id, fileId: job.fileId, projectId });

  return res.status(202).json({
    jobId: job.id,
    fileId: job.fileId,
    jobStatus: 'queued',
  });
}

export async function updateBoqPrices(req: ProjectAuthRequest, res: HttpResponse) {
  const projectId = param(req.params.projectId);
  const { items } = req.body as { items: { id: string; unitPrice: number }[] };
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items required' });
  }
  try {
    await persistBoqPrices(projectId, items);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid price update';
    const status = message === 'BOQ item not found' ? 404 : 400;
    return res.status(status).json({ error: message });
  }
  return res.json({ ok: true });
}

export async function uploadProjectFile(req: ProjectAuthRequest, res: HttpResponse) {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const projectId = param(req.params.projectId);

  const fileRow = await insertProjectFile({
    projectId,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mime: resolveUploadMime(req.file.mimetype, req.file.originalname),
    size: req.file.size,
    path: req.file.path,
    fileType: detectFileType(req.file.mimetype, req.file.originalname),
  });

  const job = await createUploadJob(projectId, fileRow.id);
  const publicFile = { ...fileRow };
  delete (publicFile as { path?: string }).path;
  return res.status(202).json({
    jobId: job.id,
    jobStatus: job.status,
    file: {
      ...publicFile,
      contentUrl: `/api/projects/${projectId}/files/${fileRow.id}/content`,
    },
  });
}
