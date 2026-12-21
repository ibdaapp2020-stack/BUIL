import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { config } from '../config';
import { authMiddleware, adminMiddleware } from '../middlewares/auth';
import { projectAccessMiddleware } from '../middlewares/projectAccess';
import * as auth from '../controllers/authController';
import * as project from '../controllers/projectController';
import * as admin from '../controllers/adminController';
import { createCheckoutSession, handleStripeWebhook, getUserSubscription } from '../services/stripeService';
import { convertDwgToPdf } from '../services/dwgConverter';
import { sanitizeFilename, detectFileType, resolveUploadMime, ALLOWED_MIMES } from '../utils/helpers';
import { db } from '../db';
import { files } from '../db/schema';
import type { ProjectAuthRequest } from '../middlewares/projectAccess';
import type { Response } from 'express';
import { param } from '../utils/param';

const router = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, path.join(config.uploadsDir, 'plans')),
  filename: (_req, file, cb) => cb(null, sanitizeFilename(file.originalname)),
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadSizeMb * 1024 * 1024, files: config.maxUploadFiles },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.includes(file.mimetype) || file.originalname.endsWith('.dwg')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  },
});

// Auth
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', authMiddleware, auth.me);
router.post('/auth/logout', authMiddleware, auth.logout);

// Projects
router.post('/projects', authMiddleware, project.createProject);
router.get('/projects', authMiddleware, project.listProjects);
router.put('/projects/:id', authMiddleware, projectAccessMiddleware, project.updateProject);
router.get('/projects/:id', authMiddleware, projectAccessMiddleware, project.getProject);
router.delete('/projects/:id', authMiddleware, projectAccessMiddleware, project.deleteProject);

// Files & upload
router.get('/projects/:projectId/files', authMiddleware, projectAccessMiddleware, project.listFiles);
router.get(
  '/projects/:projectId/files/:fileId/content',
  authMiddleware,
  projectAccessMiddleware,
  project.downloadProjectFile
);
router.post('/projects/:projectId/upload', authMiddleware, projectAccessMiddleware, upload.single('file'), async (req: ProjectAuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const projectId = param(req.params.projectId);

  const [fileRow] = await db
    .insert(files)
    .values({
      projectId,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mime: resolveUploadMime(req.file.mimetype, req.file.originalname),
      size: req.file.size,
      path: req.file.path,
      fileType: detectFileType(req.file.mimetype, req.file.originalname),
    })
    .returning();

  const job = await project.createUploadJob(projectId, fileRow.id);
  const { path: _storedPath, ...publicFile } = fileRow;
  return res.status(202).json({
    jobId: job.id,
    jobStatus: job.status,
    file: {
      ...publicFile,
      contentUrl: `/api/projects/${projectId}/files/${fileRow.id}/content`,
    },
  });
});

router.post(
  '/projects/:projectId/upload-batch',
  authMiddleware,
  projectAccessMiddleware,
  upload.array('files', config.maxUploadFiles),
  project.uploadBatch
);

// Jobs
router.get('/jobs', authMiddleware, project.getJobsBatch);
router.get('/jobs/:jobId', authMiddleware, project.getJob);
router.post(
  '/projects/:projectId/jobs/:jobId/retry',
  authMiddleware,
  projectAccessMiddleware,
  project.retryVisionJob
);

// Validation
router.get('/projects/:projectId/plan/:planId/elements', authMiddleware, projectAccessMiddleware, project.listElements);
router.get('/projects/:projectId/plan/:planId/rooms', authMiddleware, projectAccessMiddleware, project.listRooms);
router.put('/projects/:projectId/plan/:planId/rooms/:roomId', authMiddleware, projectAccessMiddleware, project.updateRoom);
router.post('/projects/:projectId/plan/:planId/elements/:elementId/confirm', authMiddleware, projectAccessMiddleware, project.confirmElementHandler);
router.post('/projects/:projectId/plan/:planId/elements/batch-confirm', authMiddleware, projectAccessMiddleware, project.batchConfirmHandler);

// Calculation
router.post('/projects/:projectId/calc/run', authMiddleware, projectAccessMiddleware, project.runCalc);
router.get('/projects/:projectId/calculations', authMiddleware, projectAccessMiddleware, project.listCalculations);
router.put('/projects/:projectId/boq/prices', authMiddleware, projectAccessMiddleware, project.updateBoqPrices);

// Reporting
router.get('/projects/:projectId/boq', authMiddleware, projectAccessMiddleware, project.getBoq);
router.get('/projects/:projectId/export/pdf', authMiddleware, projectAccessMiddleware, project.exportPdf);
router.get('/projects/:projectId/export/excel', authMiddleware, projectAccessMiddleware, project.exportExcel);
router.post('/projects/:projectId/export/send-whatsapp', authMiddleware, projectAccessMiddleware, project.sendWhatsapp);

// Subscriptions
router.post('/subscriptions/create', authMiddleware, async (req: ProjectAuthRequest, res: Response) => {
  try {
    const session = await createCheckoutSession(req.user!.sub, req.body.tier ?? 'basic');
    return res.json(session);
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
});

router.get('/subscriptions/me', authMiddleware, async (req: ProjectAuthRequest, res: Response) => {
  const sub = await getUserSubscription(req.user!.sub);
  return res.json({ subscription: sub });
});

// Stripe webhook (raw body handled in app.ts)
router.post('/webhooks/stripe', async (req, res) => {
  try {
    const sig = req.headers['stripe-signature'] as string;
    await handleStripeWebhook(req.body as Buffer, sig);
    return res.json({ received: true });
  } catch (e) {
    return res.status(400).json({ error: (e as Error).message });
  }
});

// Admin
router.get('/admin/users', authMiddleware, adminMiddleware, admin.listUsers);
router.put('/admin/users/:id', authMiddleware, adminMiddleware, admin.updateUser);
router.post('/admin/engineering_rules', authMiddleware, adminMiddleware, upload.single('file'), admin.uploadEngineeringRules);
router.get('/admin/engineering_rules', authMiddleware, adminMiddleware, admin.listEngineeringRules);

// Internal worker endpoints
router.post('/internal/convert-dwg', authMiddleware, adminMiddleware, async (req: ProjectAuthRequest, res: Response) => {
  const { inputPath } = req.body;
  if (!inputPath) return res.status(400).json({ error: 'inputPath required' });
  try {
    const out = await convertDwgToPdf(inputPath, path.join(config.uploadsDir, 'converted'));
    return res.json({ pdfPath: out });
  } catch (e) {
    return res.status(422).json({ error: (e as Error).message });
  }
});

router.post('/internal/run-vision-job', authMiddleware, adminMiddleware, project.runVisionInternal);

export default router;
