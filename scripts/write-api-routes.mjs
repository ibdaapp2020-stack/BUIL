import fs from "node:fs";
import path from "node:path";

const routes = [
  {
    file: "src/app/health/route.ts",
    body: `import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "kammut-ai",
    noCaching: true,
    note: "Redis is used ONLY for BullMQ queue — no result caching",
  });
}
`,
  },
  {
    file: "src/app/api/health/route.ts",
    body: `export { GET, runtime, dynamic } from "@/app/health/route";
`,
  },
  {
    file: "src/app/api/auth/register/route.ts",
    methods: { POST: ["register", "{ }"] },
    imports: `import * as auth from "@/services/http/authController";`,
  },
  {
    file: "src/app/api/auth/login/route.ts",
    methods: { POST: ["login", "{ }"] },
    imports: `import * as auth from "@/services/http/authController";`,
  },
  {
    file: "src/app/api/auth/me/route.ts",
    methods: { GET: ["me", "{ auth: true }"] },
    imports: `import * as auth from "@/services/http/authController";`,
  },
  {
    file: "src/app/api/auth/logout/route.ts",
    methods: { POST: ["logout", "{ auth: true }"] },
    imports: `import * as auth from "@/services/http/authController";`,
  },
  {
    file: "src/app/api/projects/route.ts",
    methods: {
      POST: ["createProject", "{ auth: true }"],
      GET: ["listProjects", "{ auth: true }"],
    },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/route.ts",
    params: true,
    methods: {
      GET: ["getProject", "{ auth: true, project: true, params: await ctx.params }"],
      PUT: ["updateProject", "{ auth: true, project: true, params: await ctx.params }"],
      DELETE: ["deleteProject", "{ auth: true, project: true, params: await ctx.params }"],
    },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/files/route.ts",
    params: true,
    methods: { GET: ["listFiles", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/files/[fileId]/content/route.ts",
    params: true,
    methods: { GET: ["downloadProjectFile", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/upload/route.ts",
    params: true,
    methods: { POST: ["uploadProjectFile", '{ auth: true, project: true, upload: "single", params: await ctx.params }'] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/upload-batch/route.ts",
    params: true,
    methods: { POST: ["uploadBatch", '{ auth: true, project: true, upload: "batch", params: await ctx.params }'] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/jobs/route.ts",
    methods: { GET: ["getJobsBatch", "{ auth: true }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/jobs/[jobId]/route.ts",
    params: true,
    methods: { GET: ["getJob", "{ auth: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/jobs/[jobId]/retry/route.ts",
    params: true,
    methods: { POST: ["retryVisionJob", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/plan/[planId]/elements/route.ts",
    params: true,
    methods: { GET: ["listElements", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/plan/[planId]/rooms/route.ts",
    params: true,
    methods: { GET: ["listRooms", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/plan/[planId]/rooms/[roomId]/route.ts",
    params: true,
    methods: { PUT: ["updateRoom", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/plan/[planId]/elements/[elementId]/confirm/route.ts",
    params: true,
    methods: { POST: ["confirmElementHandler", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/plan/[planId]/elements/batch-confirm/route.ts",
    params: true,
    methods: { POST: ["batchConfirmHandler", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/calc/run/route.ts",
    params: true,
    methods: { POST: ["runCalc", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/calculations/route.ts",
    params: true,
    methods: { GET: ["listCalculations", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/boq/prices/route.ts",
    params: true,
    methods: { PUT: ["updateBoqPrices", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/boq/route.ts",
    params: true,
    methods: { GET: ["getBoq", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/export/pdf/route.ts",
    params: true,
    methods: { GET: ["exportPdf", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/export/excel/route.ts",
    params: true,
    methods: { GET: ["exportExcel", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/projects/[projectId]/export/send-whatsapp/route.ts",
    params: true,
    methods: { POST: ["sendWhatsapp", "{ auth: true, project: true, params: await ctx.params }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
  {
    file: "src/app/api/subscriptions/create/route.ts",
    methods: { POST: ["createSubscription", "{ auth: true }"] },
    imports: `import * as subscription from "@/services/http/subscriptionController";`,
    ns: "subscription",
  },
  {
    file: "src/app/api/subscriptions/me/route.ts",
    methods: { GET: ["mySubscription", "{ auth: true }"] },
    imports: `import * as subscription from "@/services/http/subscriptionController";`,
    ns: "subscription",
  },
  {
    file: "src/app/api/webhooks/stripe/route.ts",
    methods: { POST: ["stripeWebhook", "{ rawBody: true }"] },
    imports: `import * as subscription from "@/services/http/subscriptionController";`,
    ns: "subscription",
  },
  {
    file: "src/app/api/admin/users/route.ts",
    methods: { GET: ["listUsers", "{ auth: true, admin: true }"] },
    imports: `import * as admin from "@/services/http/adminController";`,
    ns: "admin",
  },
  {
    file: "src/app/api/admin/users/[id]/route.ts",
    params: true,
    methods: { PUT: ["updateUser", "{ auth: true, admin: true, params: await ctx.params }"] },
    imports: `import * as admin from "@/services/http/adminController";`,
    ns: "admin",
  },
  {
    file: "src/app/api/admin/engineering_rules/route.ts",
    methods: {
      GET: ["listEngineeringRules", "{ auth: true, admin: true }"],
      POST: ["uploadEngineeringRules", '{ auth: true, admin: true, upload: "rules" }'],
    },
    imports: `import * as admin from "@/services/http/adminController";`,
    ns: "admin",
  },
  {
    file: "src/app/api/internal/convert-dwg/route.ts",
    methods: { POST: ["convertDwg", "{ auth: true, admin: true }"] },
    imports: `import * as subscription from "@/services/http/subscriptionController";`,
    ns: "subscription",
  },
  {
    file: "src/app/api/internal/run-vision-job/route.ts",
    methods: { POST: ["runVisionInternal", "{ auth: true, admin: true }"] },
    imports: `import * as project from "@/services/http/projectController";`,
  },
];

function nsFor(route, handler) {
  if (route.ns) return route.ns;
  if (handler === "register" || handler === "login" || handler === "me" || handler === "logout") return "auth";
  return "project";
}

for (const route of routes) {
  fs.mkdirSync(path.dirname(route.file), { recursive: true });
  if (route.body) {
    fs.writeFileSync(route.file, route.body);
    continue;
  }
  const lines = [
    `import { runRoute } from "@/lib/http/route";`,
    route.imports,
    `import type { NextRequest } from "next/server";`,
    ``,
    `export const runtime = "nodejs";`,
    `export const dynamic = "force-dynamic";`,
    `export const maxDuration = 300;`,
    ``,
  ];
  for (const [method, [handler, options]] of Object.entries(route.methods)) {
    const ns = nsFor(route, handler);
    if (route.params) {
      lines.push(`export async function ${method}(request: NextRequest, ctx: { params: Promise<Record<string, string>> }) {`);
    } else {
      lines.push(`export async function ${method}(request: NextRequest) {`);
    }
    lines.push(`  return runRoute(request, ${ns}.${handler}, ${options});`);
    lines.push(`}`);
    lines.push(``);
  }
  fs.writeFileSync(route.file, lines.join("\n"));
}

console.log(`wrote ${routes.length} route modules`);
