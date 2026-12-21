import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(from, to) {
  ensureDir(path.dirname(to));
  fs.copyFileSync(from, to);
}

function copyDir(from, to, filter = () => true) {
  if (!fs.existsSync(from)) return;
  ensureDir(to);
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (!filter(src, entry)) continue;
    if (entry.isDirectory()) copyDir(src, dest, filter);
    else copyFile(src, dest);
  }
}

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function rewrite(file, replacements) {
  if (!/\.(ts|tsx|js|mjs|json)$/.test(file)) return;
  let text = fs.readFileSync(file, "utf8");
  const original = text;
  for (const [from, to] of replacements) {
    text = text.split(from).join(to);
  }
  if (text !== original) fs.writeFileSync(file, text);
}

const skipGenerated = (src, entry) => {
  const name = entry.name;
  return !["node_modules", ".next", ".next-local", "dist", "coverage", "test-results"].includes(name);
};

// 1. Frontend app at the repo root. Flutter already owns /app, so Next stays in src/app.
copyDir(path.join(root, "frontend", "src"), path.join(root, "src"), skipGenerated);
copyDir(path.join(root, "frontend", "public"), path.join(root, "public"), skipGenerated);
copyDir(path.join(root, "frontend", "e2e"), path.join(root, "e2e"), skipGenerated);

for (const file of [
  "eslint.config.mjs",
  "playwright.config.ts",
  "playwright.local.config.ts",
  "vitest.config.ts",
  ".npmrc",
  ".prettierrc.json",
  ".prettierignore",
  ".env.example",
]) {
  const from = path.join(root, "frontend", file);
  if (fs.existsSync(from)) copyFile(from, path.join(root, file));
}

// 2. Client data access moves from services to repositories.
const repoMoves = [
  ["src/services/repository.ts", "src/repositories/repository.ts"],
  ["src/services/index.ts", "src/repositories/index.ts"],
  ["src/services/api/api-repository.ts", "src/repositories/api/api-repository.ts"],
  ["src/services/mock/mock-repository.ts", "src/repositories/mock/mock-repository.ts"],
  ["src/services/mock/mock-repository.test.ts", "src/repositories/mock/mock-repository.test.ts"],
];
for (const [from, to] of repoMoves) {
  const src = path.join(root, from);
  if (fs.existsSync(src)) {
    copyFile(src, path.join(root, to));
    fs.unlinkSync(src);
  }
}

const calcMoves = [
  ["src/services/calc/formulas.ts", "src/lib/calculations/client/formulas.ts"],
  ["src/services/calc/formulas.test.ts", "src/lib/calculations/client/formulas.test.ts"],
  ["src/services/calc/aggregate.ts", "src/lib/calculations/client/aggregate.ts"],
  ["src/services/calc/accuracy.ts", "src/lib/calculations/client/accuracy.ts"],
  ["src/services/calc/boq-i18n.ts", "src/lib/calculations/client/boq-i18n.ts"],
  ["src/services/export/files.ts", "src/lib/export/files.ts"],
];
for (const [from, to] of calcMoves) {
  const src = path.join(root, from);
  if (fs.existsSync(src)) {
    copyFile(src, path.join(root, to));
    fs.unlinkSync(src);
  }
}

for (const leftover of ["src/services/api", "src/services/mock", "src/services/calc", "src/services/export", "src/services"]) {
  const dir = path.join(root, leftover);
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

// 3. Shared calculation engine.
copyDir(path.join(root, "shared", "src"), path.join(root, "src", "lib", "calculations"), skipGenerated);
copyFile(
  path.join(root, "shared", "src", "constants", "SI.json"),
  path.join(root, "src", "constants", "SI.json"),
);
copyFile(
  path.join(root, "shared", "src", "constants", "boq.ts"),
  path.join(root, "src", "constants", "boq.ts"),
);
copyFile(path.join(root, "shared", "tests", "engine.test.ts"), path.join(root, "src", "lib", "calculations", "__tests__", "engine.test.ts"));

// 4. Server modules into the requested folders.
const backend = path.join(root, "backend", "src");
const copies = [
  ["db/index.ts", "src/lib/db/index.ts"],
  ["db/schema/index.ts", "src/lib/db/schema/index.ts"],
  ["db/seed.ts", "src/lib/db/seed.ts"],
  ["db/seedFiles.ts", "src/lib/db/seedFiles.ts"],
  ["config/index.ts", "src/lib/config/index.ts"],
  ["config/jwtSecret.ts", "src/lib/auth/jwt-secret.ts"],
  ["config/engineering_rules/SI.json", "src/lib/config/engineering_rules/SI.json"],
  ["middlewares/auth.ts", "src/lib/auth/session.ts"],
  ["middlewares/projectAccess.ts", "src/lib/auth/project-access.ts"],
  ["services/visionService.ts", "src/lib/ai/visionService.ts"],
  ["services/visionJson.ts", "src/lib/ai/visionJson.ts"],
  ["services/visionPayloadPrep.ts", "src/lib/ai/visionPayloadPrep.ts"],
  ["services/calculationFormulas.ts", "src/lib/calculations/calculationFormulas.ts"],
  ["services/roomMetrics.ts", "src/lib/calculations/roomMetrics.ts"],
  ["services/doorCounting.ts", "src/lib/calculations/doorCounting.ts"],
  ["services/roomInputBuilder.ts", "src/lib/calculations/roomInputBuilder.ts"],
  ["services/boqI18n.ts", "src/lib/calculations/boqI18n.ts"],
  ["types/index.ts", "src/types/server.ts"],
  ["utils/helpers.ts", "src/utils/helpers.ts"],
  ["utils/param.ts", "src/utils/param.ts"],
  ["test/env.ts", "src/test/env.ts"],
  ["controllers/authController.ts", "src/services/http/authController.ts"],
  ["controllers/projectController.ts", "src/services/http/projectController.ts"],
  ["controllers/adminController.ts", "src/services/http/adminController.ts"],
];

for (const [from, to] of copies) {
  copyFile(path.join(backend, from), path.join(root, to));
}

const stayInServices = [
  "validationService.ts",
  "boqData.ts",
  "uploadAccess.ts",
  "calculationService.ts",
  "itemAccuracy.ts",
  "accuracyService.ts",
  "workerBootstrap.ts",
  "stripeService.ts",
  "reportingService.ts",
  "projectNamingService.ts",
  "queueService.ts",
  "jobDispatcher.ts",
  "projectAccessService.ts",
  "dwgConverter.ts",
];
for (const file of stayInServices) {
  copyFile(path.join(backend, "services", file), path.join(root, "src", "services", file));
}

copyDir(path.join(backend, "workers"), path.join(root, "src", "workers"), skipGenerated);
copyDir(path.join(backend, "assets"), path.join(root, "src", "assets"), skipGenerated);
copyDir(path.join(root, "backend", "migrations"), path.join(root, "migrations"), skipGenerated);
copyDir(path.join(root, "backend", "scripts"), path.join(root, "scripts", "local"), skipGenerated);
copyFile(path.join(root, "backend", "docker-compose.yml"), path.join(root, "docker-compose.yml"));
copyFile(path.join(root, "backend", "drizzle.config.ts"), path.join(root, "drizzle.config.ts"));

const testMoves = {
  "visionTestMode.test.ts": "src/lib/ai/__tests__/visionTestMode.test.ts",
  "visionJson.test.ts": "src/lib/ai/__tests__/visionJson.test.ts",
  "visionPayloadPrep.test.ts": "src/lib/ai/__tests__/visionPayloadPrep.test.ts",
  "jwtSecret.test.ts": "src/lib/auth/__tests__/jwtSecret.test.ts",
  "calculationFormulas.test.ts": "src/lib/calculations/__tests__/calculationFormulas.test.ts",
  "doorCounting.test.ts": "src/lib/calculations/__tests__/doorCounting.test.ts",
  "roomMetrics.test.ts": "src/lib/calculations/__tests__/roomMetrics.test.ts",
  "boqI18n.test.ts": "src/lib/calculations/__tests__/boqI18n.test.ts",
  "visionElementsBoq.test.ts": "src/lib/calculations/__tests__/visionElementsBoq.test.ts",
  "uploadAccess.test.ts": "src/services/__tests__/uploadAccess.test.ts",
  "itemAccuracy.test.ts": "src/services/__tests__/itemAccuracy.test.ts",
  "projectNamingService.test.ts": "src/services/__tests__/projectNamingService.test.ts",
  "localDatabase.integration.test.ts": "src/services/__tests__/localDatabase.integration.test.ts",
};
for (const [from, to] of Object.entries(testMoves)) {
  copyFile(path.join(backend, "services", "__tests__", from), path.join(root, to));
}

const serviceAlias = {
  visionService: "@/lib/ai/visionService",
  visionJson: "@/lib/ai/visionJson",
  visionPayloadPrep: "@/lib/ai/visionPayloadPrep",
  calculationFormulas: "@/lib/calculations/calculationFormulas",
  roomMetrics: "@/lib/calculations/roomMetrics",
  doorCounting: "@/lib/calculations/doorCounting",
  roomInputBuilder: "@/lib/calculations/roomInputBuilder",
  boqI18n: "@/lib/calculations/boqI18n",
};

function aliasService(name) {
  return serviceAlias[name] ?? `@/services/${name}`;
}

const serverFiles = walk(path.join(root, "src")).filter((file) =>
  /[\\/](lib|services|workers|repositories|utils|types|test)[\\/]/.test(file) ||
  file.endsWith(`${path.sep}types${path.sep}server.ts`),
);

for (const file of serverFiles) {
  if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
  let text = fs.readFileSync(file, "utf8");
  const original = text;

  text = text.replace(/from ['"]@kammut\/shared['"]/g, 'from "@/lib/calculations"');
  text = text.replace(/from ['"]@kammut\/shared\/constants\/SI\.json['"]/g, 'from "@/constants/SI.json"');
  text = text.replace(/require\.resolve\(['"]@kammut\/shared\/constants\/SI\.json['"]\)/g, 'require("path").join(process.cwd(), "src/constants/SI.json")');

  text = text.replace(/from ['"]\.\.\/config\/jwtSecret['"]/g, 'from "@/lib/auth/jwt-secret"');
  text = text.replace(/from ['"]\.\.\/\.\.\/config\/jwtSecret['"]/g, 'from "@/lib/auth/jwt-secret"');
  text = text.replace(/from ['"]\.\/jwtSecret['"]/g, 'from "@/lib/auth/jwt-secret"');
  text = text.replace(/from ['"]\.\.\/config['"]/g, 'from "@/lib/config"');
  text = text.replace(/from ['"]\.\.\/\.\.\/config['"]/g, 'from "@/lib/config"');
  text = text.replace(/from ['"]\.\/config['"]/g, 'from "@/lib/config"');

  text = text.replace(/from ['"]\.\.\/db\/schema['"]/g, 'from "@/lib/db/schema"');
  text = text.replace(/from ['"]\.\.\/db['"]/g, 'from "@/lib/db"');
  text = text.replace(/from ['"]\.\/schema['"]/g, 'from "./schema"');

  text = text.replace(/from ['"]\.\.\/types['"]/g, 'from "@/types/server"');
  text = text.replace(/from ['"]\.\.\/\.\.\/types['"]/g, 'from "@/types/server"');

  text = text.replace(/from ['"]\.\.\/utils\/helpers['"]/g, 'from "@/utils/helpers"');
  text = text.replace(/from ['"]\.\.\/utils\/param['"]/g, 'from "@/utils/param"');

  text = text.replace(/from ['"]\.\.\/middlewares\/auth['"]/g, 'from "@/lib/auth/session"');
  text = text.replace(/from ['"]\.\.\/middlewares\/projectAccess['"]/g, 'from "@/lib/auth/project-access"');
  text = text.replace(/from ['"]\.\/auth['"]/g, 'from "@/lib/auth/session"');

  text = text.replace(/from ['"]\.\.\/workers\/([^'"]+)['"]/g, 'from "@/workers/$1"');
  text = text.replace(/from ['"]\.\.\/services\/([^'"]+)['"]/g, (_m, name) => `from "${aliasService(name)}"`);

  text = text.replace(/from ['"]\.\/([^'"]+)['"]/g, (match, name) => {
    if (serviceAlias[name] && file.includes(`${path.sep}services${path.sep}`)) {
      return `from "${serviceAlias[name]}"`;
    }
    if (file.includes(`${path.sep}lib${path.sep}ai${path.sep}`) && ["visionService", "visionJson", "visionPayloadPrep"].includes(name)) {
      return match;
    }
    return match;
  });

  if (text !== original) fs.writeFileSync(file, text);
}

// Tests that used relative imports to sibling modules.
const testRewrites = [
  ["src/lib/ai/__tests__/visionTestMode.test.ts", [
    ['from "../visionService"', 'from "@/lib/ai/visionService"'],
    ['from "../../config"', 'from "@/lib/config"'],
  ]],
  ["src/lib/ai/__tests__/visionJson.test.ts", [['from "../visionJson"', 'from "@/lib/ai/visionJson"']]],
  ["src/lib/ai/__tests__/visionPayloadPrep.test.ts", [['from "../visionPayloadPrep"', 'from "@/lib/ai/visionPayloadPrep"']]],
  ["src/lib/auth/__tests__/jwtSecret.test.ts", [['from "../../config/jwtSecret"', 'from "@/lib/auth/jwt-secret"']]],
  ["src/lib/calculations/__tests__/calculationFormulas.test.ts", [['from "../../services/calculationFormulas"', 'from "@/lib/calculations/calculationFormulas"']]],
  ["src/lib/calculations/__tests__/doorCounting.test.ts", [['from "../doorCounting"', 'from "@/lib/calculations/doorCounting"']]],
  ["src/lib/calculations/__tests__/roomMetrics.test.ts", [
    ['from "../roomMetrics"', 'from "@/lib/calculations/roomMetrics"'],
    ['from "../roomInputBuilder"', 'from "@/lib/calculations/roomInputBuilder"'],
  ]],
  ["src/lib/calculations/__tests__/boqI18n.test.ts", [['from "../boqI18n"', 'from "@/lib/calculations/boqI18n"']]],
  ["src/lib/calculations/__tests__/visionElementsBoq.test.ts", [
    ['from "../roomInputBuilder"', 'from "@/lib/calculations/roomInputBuilder"'],
    ['from "../calculationFormulas"', 'from "@/lib/calculations/calculationFormulas"'],
    ['from "../roomMetrics"', 'from "@/lib/calculations/roomMetrics"'],
  ]],
  ["src/lib/calculations/__tests__/engine.test.ts", [
    ['from "../src"', 'from "@/lib/calculations"'],
    ['from "../src/constants/SI.json"', 'from "@/constants/SI.json"'],
    ['from "../src/types"', 'from "@/lib/calculations/types"'],
  ]],
  ["src/services/__tests__/uploadAccess.test.ts", [['from "../uploadAccess"', 'from "@/services/uploadAccess"']]],
  ["src/services/__tests__/itemAccuracy.test.ts", [['from "../itemAccuracy"', 'from "@/services/itemAccuracy"']]],
  ["src/services/__tests__/projectNamingService.test.ts", [
    ['from "../projectNamingService"', 'from "@/services/projectNamingService"'],
    ['from "../../types"', 'from "@/types/server"'],
  ]],
];
for (const [rel, pairs] of testRewrites) {
  rewrite(path.join(root, rel), pairs);
}

// Client imports.
const clientReplacements = [
  ['from "@/services/calc/formulas"', 'from "@/lib/calculations/client/formulas"'],
  ['from "@/services/calc/aggregate"', 'from "@/lib/calculations/client/aggregate"'],
  ['from "@/services/calc/accuracy"', 'from "@/lib/calculations/client/accuracy"'],
  ['from "@/services/calc/boq-i18n"', 'from "@/lib/calculations/client/boq-i18n"'],
  ['from "@/services/export/files"', 'from "@/lib/export/files"'],
  ['from "@/services/repository"', 'from "@/repositories/repository"'],
  ['from "@/services/api/api-repository"', 'from "@/repositories/api/api-repository"'],
  ['from "@/services/mock/mock-repository"', 'from "@/repositories/mock/mock-repository"'],
  ['from "@/services"', 'from "@/repositories"'],
  ['from "@kammut/shared/constants/SI.json"', 'from "@/constants/SI.json"'],
  ['from "@kammut/shared"', 'from "@/lib/calculations"'],
  ['from "@/services/calc/formulas"', 'from "@/lib/calculations/client/formulas"'],
];
for (const file of walk(path.join(root, "src"))) {
  rewrite(file, clientReplacements);
}

console.log("Architecture files copied and imports rewritten.");
