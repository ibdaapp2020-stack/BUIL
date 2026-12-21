import dotenv from "dotenv";
import { resolveJwtSecret } from "@/lib/auth/jwt-secret";

dotenv.config();
dotenv.config({ path: ".env.local" });

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const config = {
  port: parseInt(process.env.PORT ?? "3000", 10),
  nodeEnv: process.env.NODE_ENV ?? "development",
  databaseUrl: process.env.DATABASE_URL ?? "postgresql://kammut:kammut@127.0.0.1:5469/kammut",
  redisUrl: process.env.REDIS_URL ?? "redis://127.0.0.1:6369",
  get jwtSecret() {
    return resolveJwtSecret(process.env.NODE_ENV ?? "development", process.env.JWT_SECRET);
  },
  claudeApiKey: process.env.CLAUDE_API_KEY ?? "",
  visionTestMode: process.env.VISION_TEST_MODE === "true" || !process.env.CLAUDE_API_KEY,
  visionModel: process.env.CLAUDE_VISION_MODEL ?? "claude-opus-4-6",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  stripePriceBasic: process.env.STRIPE_PRICE_BASIC ?? "",
  stripePricePro: process.env.STRIPE_PRICE_PRO ?? "",
  uploadsDir: process.env.UPLOADS_DIR ?? "./uploads",
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  isWorker: process.env.WORKER === "true",
  runWorkers:
    process.env.RUN_WORKERS === "true" ||
    (process.env.NEXT_PUBLIC_DATA_SOURCE === "local" && process.env.RUN_WORKERS !== "false"),
  maxUploadSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB ?? "50", 10),
  maxUploadFiles: parseInt(process.env.MAX_UPLOAD_FILES ?? "16", 10),
  noCaching: true as const,
};

export type AppConfig = typeof config;
void required;
