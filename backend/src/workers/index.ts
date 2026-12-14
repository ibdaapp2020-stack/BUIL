import { config } from '../config';
import { startWorkers, stopWorkers } from '../services/workerBootstrap';

console.log('Kammut AI standalone worker process (BullMQ — queue only, NO caching)...');
startWorkers();

process.on('SIGTERM', async () => {
  await stopWorkers();
  process.exit(0);
});
