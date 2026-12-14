import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config';
import routes from './routes';
import { errorHandler } from './middlewares/auth';
import { ensureUploadDirs } from './services/dwgConverter';

export async function createApp() {
  await ensureUploadDirs();

  const app = express();

  // Required when behind ngrok / Docker / reverse proxy (X-Forwarded-For)
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') }));

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      // Multi-file uploads poll job status frequently (up to 16 files × ~20 min).
      max: 5000,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => {
        const p = req.path;
        return (
          p === '/health' ||
          p.startsWith('/api/jobs') ||
          p === '/api/health'
        );
      },
    })
  );

  // Stripe webhook needs raw body
  app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }));

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'kammut-ai-backend',
      noCaching: true,
      note: 'Redis is used ONLY for BullMQ queue — no result caching',
    });
  });

  app.use('/api', routes);

  // Serve exports for download links
  app.use('/uploads', express.static(path.resolve(config.uploadsDir)));

  app.use(errorHandler);

  return app;
}
