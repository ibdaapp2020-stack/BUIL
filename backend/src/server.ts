import { createApp } from './app';
import { config } from './config';
import { startWorkers } from './services/workerBootstrap';

async function main() {
  if (config.runWorkers) {
    startWorkers();
  } else {
    console.warn('[worker] RUN_WORKERS=false — jobs will stay queued unless worker process is running');
  }

  const app = await createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Kammut AI API listening on 0.0.0.0:${config.port} [${config.nodeEnv}]`);
    console.log('NO CACHING — Redis is queue-only (BullMQ)');
    if (config.runWorkers) console.log('Workers: in-process (RUN_WORKERS=true)');
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
