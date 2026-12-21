import { eq, and, isNull, desc, inArray } from 'drizzle-orm';
import { db } from '../db';
import { projects, files, jobs, plans, calculations, boqItems, elements } from '../db/schema';
import { enqueueExportJob } from '../services/queueService';
import { dispatchVisionJob, dispatchCalcJob } from '../services/jobDispatcher';
import { listPlanElements, listPlanRooms, updateRoomName, confirmElement, batchConfirmElements } from '../services/validationService';
import { getBoqRows, generatePdf, generateExcel } from '../services/reportingService';
import { listProjectCalculations } from '../services/calculationService';
import { softDeleteOwnedProject, getOwnedActiveProject } from '../services/projectAccessService';
import { resolveBoqLang } from '../services/boqI18n';
import {
  assessProjectAccuracy,
  buildItemAccuracyContext,
  localizeAccuracyReasons,
} from '../services/accuracyService';
import { buildItemAccuracy } from '../services/itemAccuracy';
import { runVisionJobById } from '../workers/visionWorker';
import type { ProjectAuthRequest } from '../middlewares/projectAccess';
import type { Response } from 'express';
import { param } from '../utils/param';
import { detectFileType, resolveUploadMime } from '../utils/helpers';
import { config } from '../config';
import { publicJobResult, resolveUploadFile } from '../services/uploadAccess';

function publicStoredFile(projectId: string, file: typeof files.$inferSelect) {
  const { path: _storedPath, ...rest } = file;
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

export async function createProject(req: ProjectAuthRequest, res: Response) {
  const { title, address, language } = req.body;
  const [project] = await db
    .insert(projects)
    .values({
      userId: req.user!.sub,
      title: title ?? 'פרויקט חדש',
      address,
      language: language ?? 'he',
    })
    .returning();
  return res.status(201).json({ project });
}

export async function listProjects(req: ProjectAuthRequest, res: Response) {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.userId, req.user!.sub), isNull(projects.deletedAt)))
    .orderBy(desc(projects.createdAt));
  return res.json({ projects: rows });
}

export async function getProject(req: ProjectAuthRequest, res: Response) {
  const id = param(req.params.id);
  if (!req.project) return res.status(404).json({ error: 'Not found' });

  const projectFiles = await db.select().from(files).where(eq(files.projectId, id));
  const projectPlans = await db.select().from(plans).where(eq(plans.projectId, id));
  return res.json({
    project: req.project,
    files: projectFiles.map((file) => publicStoredFile(id, file)),
    plans: projectPlans,
  });
}

export async function updateProject(req: ProjectAuthRequest, res: Response) {
  const id = param(req.params.id);
  const { title, address } = req.body as { title?: string; address?: string };

  if (!title?.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  if (!req.project) return res.status(404).json({ error: 'Not found' });

  const [project] = await db
    .update(projects)
    .set({
      title: title.trim().slice(0, 500),
      ...(address !== undefined ? { address: address?.trim() || null } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
    .returning();

  if (!project) return res.status(404).json({ error: 'Not found' });
  return res.json({ project });
}

export async function deleteProject(req: ProjectAuthRequest, res: Response) {
  const id = param(req.params.id);
  const deleted = await softDeleteOwnedProject(req.user!.sub, id);
  if (!deleted) return res.status(404).json({ error: 'Not found' });
  return res.json({ ok: true, deletedAt: deleted.deletedAt });
}

export async function listFiles(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const rows = await db.select().from(files).where(eq(files.projectId, projectId));
  return res.json({
    files: rows.map((file) => publicStoredFile(projectId, file)),
  });
}

export async function downloadProjectFile(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const fileId = param(req.params.fileId);
  const [file] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.projectId, projectId)))
    .limit(1);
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

export async function getJob(req: ProjectAuthRequest, res: Response) {
  const [job] = await db.select().from(jobs).where(eq(jobs.id, param(req.params.jobId))).limit(1);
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
export async function getJobsBatch(req: ProjectAuthRequest, res: Response) {
  const raw = String(req.query.ids ?? '');
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  if (ids.length === 0) {
    return res.status(400).json({ error: 'ids query param required (comma-separated)' });
  }

  const rows = await db.select().from(jobs).where(inArray(jobs.id, ids));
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

export async function listElements(req: ProjectAuthRequest, res: Response) {
  const els = await listPlanElements(param(req.params.planId));
  return res.json({ elements: els });
}

export async function listRooms(req: ProjectAuthRequest, res: Response) {
  const rows = await listPlanRooms(param(req.params.planId));
  return res.json({ rooms: rows });
}

export async function updateRoom(req: ProjectAuthRequest, res: Response) {
  const { name } = req.body as { name?: string };
  if (!name?.trim()) return res.status(400).json({ error: 'Name required' });
  const room = await updateRoomName(param(req.params.roomId), name);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  return res.json({ room });
}

export async function confirmElementHandler(req: ProjectAuthRequest, res: Response) {
  const { action, corrected_dimensions } = req.body;
  const result = await confirmElement(
    param(req.params.elementId),
    req.user!.sub,
    action ?? 'accept',
    corrected_dimensions
  );
  return res.json(result);
}

export async function batchConfirmHandler(req: ProjectAuthRequest, res: Response) {
  const { elementIds } = req.body;
  const result = await batchConfirmElements(elementIds ?? [], req.user!.sub);
  return res.json(result);
}

export async function runCalc(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const [job] = await db
    .insert(jobs)
    .values({ projectId, type: 'calc', status: 'queued' })
    .returning();
  await dispatchCalcJob({ jobId: job.id, projectId });
  return res.status(202).json({ jobId: job.id, jobStatus: 'queued' });
}

export async function listCalculations(req: ProjectAuthRequest, res: Response) {
  const rows = await listProjectCalculations(param(req.params.projectId));
  return res.json({ calculations: rows });
}

export async function getBoq(req: ProjectAuthRequest, res: Response) {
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

export async function exportPdf(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const filePath = await generatePdf(projectId, lang);
  res.setHeader('Content-Type', 'application/pdf');
  return res.download(filePath, `boq-${projectId}.pdf`);
}

export async function exportExcel(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const filePath = await generateExcel(projectId, lang);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  return res.download(filePath, `boq-${projectId}.xlsx`);
}

export async function sendWhatsapp(req: ProjectAuthRequest, res: Response) {
  const { exportType } = req.body;
  const projectId = param(req.params.projectId);
  const lang = langFromRequest(req);
  const [job] = await db
    .insert(jobs)
    .values({
      projectId,
      type: 'report',
      status: 'queued',
    })
    .returning();
  const format = exportType === 'excel' ? 'excel' : 'pdf';
  await enqueueExportJob({ jobId: job.id, projectId, format, lang });
  return res.json({
    shareLink: `/api/jobs/${job.id}`,
    message: 'MVP: poll job status then download result_path',
  });
}

export async function runVisionInternal(req: ProjectAuthRequest, res: Response) {
  await runVisionJobById(req.body.jobId);
  return res.json({ ok: true });
}

export async function createUploadJob(projectId: string, fileId: string) {
  const [job] = await db
    .insert(jobs)
    .values({ projectId, fileId, type: 'vision', status: 'queued', progress: 0 })
    .returning();
  await dispatchVisionJob({ jobId: job.id, fileId, projectId });
  return job;
}

export async function uploadBatch(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const uploaded = req.files as Express.Multer.File[] | undefined;
  if (!uploaded?.length) return res.status(400).json({ error: 'No files uploaded' });

  const fileRows = await Promise.all(
    uploaded.map(async (f) => {
      const [fileRow] = await db
        .insert(files)
        .values({
          projectId,
          filename: f.filename,
          originalName: f.originalname,
          mime: resolveUploadMime(f.mimetype, f.originalname),
          size: f.size,
          path: f.path,
          fileType: detectFileType(f.mimetype, f.originalname),
        })
        .returning();
      return fileRow;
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
export async function retryVisionJob(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const jobId = param(req.params.jobId);

  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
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

  await db
    .update(jobs)
    .set({
      status: 'queued',
      progress: 0,
      error: null,
      resultPath: null,
      updatedAt: new Date(),
    })
    .where(eq(jobs.id, jobId));

  await dispatchVisionJob({ jobId: job.id, fileId: job.fileId, projectId });

  return res.status(202).json({
    jobId: job.id,
    fileId: job.fileId,
    jobStatus: 'queued',
  });
}

export async function updateBoqPrices(req: ProjectAuthRequest, res: Response) {
  const projectId = param(req.params.projectId);
  const { items } = req.body as { items: { id: string; unitPrice: number }[] };
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items required' });
  }
  try {
    await db.transaction(async (tx) => {
      for (const item of items) {
        if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
          throw new Error('Invalid unit price');
        }
        const [row] = await tx
          .select()
          .from(boqItems)
          .where(and(eq(boqItems.id, item.id), eq(boqItems.projectId, projectId)))
          .limit(1);
        if (!row) throw new Error('BOQ item not found');
        const total = parseFloat(String(row.quantity)) * item.unitPrice;
        await tx
          .update(boqItems)
          .set({ unitPrice: String(item.unitPrice), total: String(total) })
          .where(and(eq(boqItems.id, item.id), eq(boqItems.projectId, projectId)));
        await tx
          .update(calculations)
          .set({ unitPrice: String(item.unitPrice) })
          .where(and(eq(calculations.projectId, projectId), eq(calculations.itemKey, row.itemKey)));
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid price update';
    const status = message === 'BOQ item not found' ? 404 : 400;
    return res.status(status).json({ error: message });
  }
  return res.json({ ok: true });
}

export { elements };
