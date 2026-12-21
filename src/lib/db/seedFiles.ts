import fs from 'fs/promises';
import path from 'path';
import { config } from "@/lib/config";

/**
 * Copy sample files from dev-samples/ into uploads/plans for local testing.
 * Place actual PDF/PNG files in /dev_samples/ before running.
 */
async function seedFiles() {
  const samplesDir = path.join(process.cwd(), '..', 'dev_samples');
  const destDir = path.join(config.uploadsDir, 'plans');
  await fs.mkdir(destDir, { recursive: true });

  let files: string[];
  try {
    files = await fs.readdir(samplesDir);
  } catch {
    console.log('No dev_samples/ directory found. Create it and add sample plan files.');
    process.exit(0);
  }

  for (const f of files) {
    if (f.startsWith('.')) continue;
    await fs.copyFile(path.join(samplesDir, f), path.join(destDir, f));
    console.log(`Copied ${f}`);
  }

  console.log('Sample files copied to uploads/plans');
  process.exit(0);
}

seedFiles().catch(console.error);
