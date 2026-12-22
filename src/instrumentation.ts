export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const mode = process.env.NEXT_PUBLIC_DATA_SOURCE ?? "mock";
  if (mode === "mock" || mode === "firebase") return;
  if (mode !== "local" && process.env.RUN_WORKERS !== "true") return;
  const { startWorkers } = await import("@/services/workerBootstrap");
  const { ensureUploadDirs } = await import("@/services/dwgConverter");
  await ensureUploadDirs();
  startWorkers();
}
