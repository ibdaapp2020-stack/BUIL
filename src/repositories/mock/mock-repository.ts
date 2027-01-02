import { indexPreservedPrices, preservedUnitPrice } from "@/lib/calculations";
import { buildTakeoff } from "@/lib/calculations/client/aggregate";
import { buildItemAccuracy, type ItemAccuracyContext } from "@/lib/calculations/client/accuracy";
import { boqDescription, boqUnit } from "@/lib/calculations/client/boq-i18n";
import { buildExcel, buildPdf } from "@/lib/export/files";
import { RepositoryError, type AppRepository, type UploadHooks } from "@/repositories/repository";
import { boqCategory } from "@/utils/boq";
import { createId, nowIso } from "@/utils/id";
import { detectFileType, isAllowedPlanFile, MAX_UPLOAD_FILES } from "@/config/env";
import { analyzePlanInBrowser } from "@/lib/plans/clientAnalyze";
import { inferRoomFlags } from "@/lib/calculations";
import {
  createSeed,
  SI_RULES,
  type MockDatabase,
  type StoredJob,
} from "@/data/seed";
import { mergeAvrahamiProjects } from "@/mocks/avrahamiProjects";
import { enrichRoomsForTakeoff } from "@/lib/calculations/structureEstimate";
import { loadPlanBlob, savePlanBlob } from "@/lib/plans/planBlobStore";
import { readRebarLayout } from "@/lib/plans/rebarParse";
import { stackedProjectRooms } from "@/lib/plans/projectRooms";
import type {
  BoqLine,
  BoqQuery,
  BoqResponse,
  EngineeringRules,
  Job,
  Lang,
  PlanElement,
  PlanFile,
  Project,
  ProjectQuery,
  Role,
  Room,
  RoomUpdateInput,
  UploadInput,
  User,
} from "@/types/domain";

const DB_KEY = "kammut.mock.db";
const TOKEN_KEY = "token";
const QUEUE_MS = 700;
const PROCESS_MS = 1600;
const analysisQueue: Array<{ repo: MockRepository; jobId: string; fileId: string }> = [];
let analysisPump: Promise<void> | null = null;

async function pumpAnalysisQueue(): Promise<void> {
  if (analysisPump) return analysisPump;
  analysisPump = (async () => {
    while (analysisQueue.length > 0) {
      const next = analysisQueue.shift();
      if (!next) break;
      await next.repo.runPlanAnalysis(next.jobId, next.fileId);
    }
  })().finally(() => {
    analysisPump = null;
  });
  return analysisPump;
}

function enqueueAnalysis(repo: MockRepository, jobId: string, fileId: string): void {
  analysisQueue.push({ repo, jobId, fileId });
  void pumpAnalysisQueue();
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

export function browserStore(): KeyValueStore {
  if (typeof window === "undefined") return memoryStore();
  return window.localStorage;
}

function publicJob(job: StoredJob): Job {
  return {
    id: job.id,
    projectId: job.projectId,
    fileId: job.fileId,
    type: job.type,
    status: job.status,
    progress: job.progress,
    error: job.error,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  };
}

function publicUser(user: MockDatabase["users"][number]): User {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

const uploadedBlobs = new Map<string, { bytes: Uint8Array; mime: string; filename: string }>();

export class MockRepository implements AppRepository {
  constructor(private readonly store: KeyValueStore) {
    this.db = this.load();
  }

  private db: MockDatabase;

  private load(): MockDatabase {
    const raw = this.store.getItem(DB_KEY);
    if (!raw) {
      const seeded = createSeed();
      this.store.setItem(DB_KEY, JSON.stringify(seeded));
      return seeded;
    }
    try {
      const parsed = JSON.parse(raw) as MockDatabase;
      if (mergeAvrahamiProjects(parsed)) {
        this.store.setItem(DB_KEY, JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      const seeded = createSeed();
      this.store.setItem(DB_KEY, JSON.stringify(seeded));
      return seeded;
    }
  }

  private save(): void {
    this.store.setItem(DB_KEY, JSON.stringify(this.db));
  }

  /** Finish queued mock jobs immediately. Used by tests and not by the UI timer. */
  completePendingJobs(): void {
    for (const job of this.db.jobs) {
      if (job.status !== "done" && job.status !== "failed") {
        job.startedAt = new Date(0).toISOString();
      }
    }
    this.tick(Date.now());
  }

  private currentUser(): MockDatabase["users"][number] {
    const token = this.store.getItem(TOKEN_KEY);
    const session = this.db.sessions.find((item) => item.token === token);
    const user = this.db.users.find((item) => item.id === session?.userId);
    if (!user) throw new RepositoryError("Unauthorized", 401);
    return user;
  }

  private requireAdmin(): MockDatabase["users"][number] {
    const user = this.currentUser();
    if (user.role !== "admin") throw new RepositoryError("Admin access required", 403);
    return user;
  }

  private ownProject(id: string): Project {
    const user = this.currentUser();
    const project = this.db.projects.find((item) => item.id === id && item.deletedAt == null);
    if (!project || project.userId !== user.id) throw new RepositoryError("Not found", 404);
    return project;
  }

  private rulesFor(code: string): EngineeringRules {
    return this.db.rules.find((rule) => rule.code === code)?.jsonConfig ?? SI_RULES;
  }

  private tick(now = Date.now()): void {
    let changed = false;
    for (const job of this.db.jobs) {
      if (job.status === "done" || job.status === "failed") continue;
      const elapsed = now - new Date(job.startedAt).getTime();
      if (elapsed < QUEUE_MS) {
        if (job.status !== "queued" || job.progress !== 8) {
          job.status = "queued";
          job.progress = 8;
          job.updatedAt = new Date(now).toISOString();
          changed = true;
        }
        continue;
      }
      if (elapsed < QUEUE_MS + PROCESS_MS || (job.type === "vision" && job.fileId && !job.analysisReady && !job.failCode)) {
        const progress = Math.min(95, 10 + Math.round(((elapsed - QUEUE_MS) / PROCESS_MS) * 80));
        if (job.status !== "processing" || job.progress !== progress) {
          job.status = "processing";
          job.progress = Math.min(progress, job.analysisReady ? 95 : 70);
          job.updatedAt = new Date(now).toISOString();
          changed = true;
        }
        continue;
      }
      this.finishJob(job, now);
      changed = true;
    }
    if (changed) this.save();
  }

  private finishJob(job: StoredJob, now: number): void {
    job.updatedAt = new Date(now).toISOString();
    if (job.failCode) {
      job.status = "failed";
      job.progress = job.progress || 40;
      job.error = job.failCode;
      job.applied = true;
      return;
    }
    if (job.type === "vision" && job.fileId) {
      this.materializeVision(job);
    }
    if (job.type === "calc") {
      const rooms = this.roomsForTakeoff(job.projectId);
      if (rooms.length === 0) {
        job.status = "failed";
        job.error = "CALC_FAILED";
        job.applied = true;
        return;
      }
      this.materializeCalc(job.projectId);
    }
    job.status = "done";
    job.progress = 100;
    job.error = null;
    job.applied = true;
  }

  private roomsForLatestPlan(projectId: string): Room[] {
    const plans = this.db.plans
      .filter((plan) => plan.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const latest = plans[0];
    if (!latest) return [];
    return this.db.rooms.filter((room) => room.planId === latest.id);
  }

  private roomsForTakeoff(projectId: string): Room[] {
    const plans = this.db.plans.filter((plan) => plan.projectId === projectId);
    const files = this.db.files.filter((file) => file.projectId === projectId);
    const rooms = this.db.rooms.filter((room) => plans.some((plan) => plan.id === room.planId));
    const combined = stackedProjectRooms(plans, files, rooms);
    const stacked = combined.length > 0 ? combined : this.roomsForLatestPlan(projectId);
    const rebar = plans.map((plan) => readRebarLayout(plan.rawMeta?.rebar)).find((item) => item) ?? null;
    return enrichRoomsForTakeoff(stacked, rebar);
  }

  private materializeVision(job: StoredJob): void {
    if (job.applied || !job.fileId) return;
    const file = this.db.files.find((item) => item.id === job.fileId);
    const planId = createId();
    const createdAt = nowIso();
    const isDwg = file?.fileType === "dwg";
    const analyzed = job.analysis?.rooms ?? [];
    const reference = job.analysis?.geometry === false;
    const floorNos = new Set(analyzed.map((room) => room.floor));
    this.db.plans.push({
      id: planId,
      projectId: job.projectId,
      fileId: job.fileId,
      floorsCount: Math.max(1, floorNos.size || (job.analysis?.floor != null ? 1 : 1)),
      scale: "1:50",
      rawMeta: {
        source: analyzed.length > 0 ? "plan-ocr" : reference ? "sheet-catalog" : "mock-vision",
        kind: job.analysis?.kind ?? "unknown",
        notes: job.analysis?.notes ?? [],
        sheetRole: job.analysis?.sheetRole,
        floor: job.analysis?.floor,
        geometry: job.analysis?.geometry !== false,
        rebar: job.analysis?.rebar ?? null,
        ...(isDwg ? { dwgConversion: "simulated" } : {}),
      },
      createdAt,
    });
    const rooms = analyzed.length > 0 ? roomsFromAnalysis(planId, analyzed) : reference ? [] : synthesizedRooms(planId);
    this.db.rooms.push(...rooms);
    this.db.elements.push(
      ...(analyzed.length > 0
        ? elementsFromOpenings(planId, rooms, job.analysis?.openings ?? [])
        : reference
          ? []
          : synthesizedElements(planId, rooms[0]?.id ?? null)),
    );
    job.applied = true;
  }

  async runPlanAnalysis(jobId: string, fileId: string): Promise<void> {
    const job = this.db.jobs.find((item) => item.id === jobId);
    const stored = uploadedBlobs.get(fileId);
    if (!job || !stored) {
      if (job) {
        job.analysisReady = true;
        this.save();
      }
      return;
    }
    try {
      const analysis = await analyzePlanInBrowser(stored);
      job.analysis = analysis;
      job.analysisReady = true;
    } catch (error) {
      job.failCode = error instanceof Error ? error.message : "VISION_EMPTY";
      job.analysisReady = true;
    }
    this.save();
  }

  private materializeCalc(projectId: string): void {
    const project = this.db.projects.find((item) => item.id === projectId);
    const rooms = this.roomsForTakeoff(projectId);
    const roomIds = new Set(rooms.map((room) => room.id));
    const elements = this.db.elements.filter((element) => element.roomId != null && roomIds.has(element.roomId));
    const takeoff = buildTakeoff(rooms, this.rulesFor(project?.engineeringCode ?? "SI"), elements);
    const previous = this.db.boq.filter((item) => item.projectId === projectId);
    const prices = indexPreservedPrices(
      previous.map((item) => ({
        itemKey: item.itemKey,
        unit: boqUnit(item.itemKey, "he"),
        unitPrice: item.unitPrice,
      })),
    );
    const previousIds = new Map(previous.map((item) => [item.itemKey, item.id]));
    this.db.boq = this.db.boq.filter((item) => item.projectId !== projectId);
    this.db.breakdown = this.db.breakdown.filter((item) => item.projectId !== projectId);
    takeoff.items.forEach((item, index) => {
      this.db.boq.push({
        id: previousIds.get(item.itemKey) ?? createId(),
        projectId,
        itemNo: index + 1,
        itemKey: item.itemKey,
        quantity: item.quantity,
        unitPrice: preservedUnitPrice(prices, item.itemKey, boqUnit(item.itemKey, "he")),
      });
    });
    for (const line of takeoff.breakdown) {
      this.db.breakdown.push({ projectId, ...line });
    }
  }

  private issueSession(userId: string): string {
    const token = `mock.${userId}.${createId()}`;
    this.db.sessions = this.db.sessions.filter((session) => session.userId !== userId);
    this.db.sessions.push({ token, userId });
    this.store.setItem(TOKEN_KEY, token);
    this.save();
    return token;
  }

  async login(input: { email: string; password: string }) {
    const user = this.db.users.find((item) => item.email.toLowerCase() === input.email.trim().toLowerCase());
    if (!user || user.password !== input.password) {
      throw new RepositoryError("Invalid email or password", 401);
    }
    const token = this.issueSession(user.id);
    return { token, user: publicUser(user) };
  }

  async register(input: { name: string; email: string; password: string }) {
    const email = input.email.trim().toLowerCase();
    if (!input.name.trim() || !email || !input.password) {
      throw new RepositoryError("name, email, password required", 400);
    }
    if (this.db.users.some((user) => user.email.toLowerCase() === email)) {
      throw new RepositoryError("Email already registered", 409);
    }
    const user = {
      id: createId(),
      email,
      name: input.name.trim(),
      role: "user" as const,
      password: input.password,
    };
    this.db.users.push(user);
    this.db.subscriptions.push({
      userId: user.id,
      tier: "basic",
      status: "inactive",
      currentPeriodEnd: null,
    });
    const token = this.issueSession(user.id);
    return { token, user: publicUser(user) };
  }

  async me() {
    return publicUser(this.currentUser());
  }

  async logout() {
    const token = this.store.getItem(TOKEN_KEY);
    this.db.sessions = this.db.sessions.filter((session) => session.token !== token);
    this.store.removeItem(TOKEN_KEY);
    this.save();
  }

  async restoreSession() {
    const token = this.store.getItem(TOKEN_KEY);
    if (!token) return null;
    const session = this.db.sessions.find((item) => item.token === token);
    const user = this.db.users.find((item) => item.id === session?.userId);
    return user ? publicUser(user) : null;
  }

  async listProjects(query: ProjectQuery = {}) {
    const user = this.currentUser();
    const search = query.search?.trim().toLowerCase() ?? "";
    let rows = this.db.projects.filter((project) => project.userId === user.id && project.deletedAt == null);
    if (search) {
      rows = rows.filter((project) =>
        `${project.title} ${project.address ?? ""}`.toLowerCase().includes(search),
      );
    }
    const sort = query.sort ?? "createdAt";
    const dir = query.dir ?? "desc";
    rows.sort((a, b) => {
      const left = a[sort] ?? "";
      const right = b[sort] ?? "";
      const cmp = String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
      return dir === "asc" ? cmp : -cmp;
    });
    return rows;
  }

  async getProject(id: string) {
    const project = this.ownProject(id);
    return {
      project,
      plans: this.db.plans.filter((plan) => plan.projectId === id),
      files: this.db.files.filter((file) => file.projectId === id),
    };
  }

  async createProject(input: { title: string; language: string; address?: string }) {
    const user = this.currentUser();
    const stamp = nowIso();
    const project: Project = {
      id: createId(),
      userId: user.id,
      title: (input.title || "פרויקט חדש").trim().slice(0, 500),
      address: input.address?.trim() || null,
      language: input.language || "he",
      engineeringCode: "SI",
      createdAt: stamp,
      updatedAt: stamp,
      deletedAt: null,
    };
    this.db.projects.push(project);
    this.save();
    return { project };
  }

  async updateProject(id: string, input: { title: string; address?: string }) {
    const project = this.ownProject(id);
    if (!input.title.trim()) throw new RepositoryError("Title is required", 400);
    project.title = input.title.trim().slice(0, 500);
    if (input.address !== undefined) project.address = input.address.trim() || null;
    project.updatedAt = nowIso();
    this.save();
    return { project };
  }

  async deleteProject(id: string) {
    const project = this.ownProject(id);
    project.deletedAt = nowIso();
    project.updatedAt = project.deletedAt;
    this.save();
  }

  async uploadFiles(projectId: string, files: UploadInput[], hooks?: UploadHooks) {
    this.ownProject(projectId);
    if (files.length === 0) return [];
    if (files.length > MAX_UPLOAD_FILES) {
      throw new RepositoryError(`Maximum ${MAX_UPLOAD_FILES} files per upload`, 400);
    }
    const invalid = files.find((file) => !isAllowedPlanFile(file.name));
    if (invalid) throw new RepositoryError("Invalid file type", 400);
    const results = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (!file) continue;
      hooks?.onFileStart?.(index + 1, files.length);
      const stamp = nowIso();
      const stored: PlanFile = {
        id: createId(),
        projectId,
        filename: file.name,
        originalName: file.name,
        mime: file.type || "application/octet-stream",
        size: file.size,
        path: `mock://${file.name}`,
        fileType: detectFileType(file.type, file.name),
        uploadedAt: stamp,
      };
      this.db.files.push(stored);
      if (file.blob) {
        const buffer = await file.blob.arrayBuffer();
        const storedBlob = {
          bytes: new Uint8Array(buffer),
          mime: stored.mime,
          filename: stored.originalName,
        };
        uploadedBlobs.set(stored.id, storedBlob);
        void savePlanBlob(stored.id, storedBlob);
      }
      const fail = file.name.toLowerCase().includes("fail");
      const job: StoredJob = {
        id: createId(),
        projectId,
        fileId: stored.id,
        type: "vision",
        status: "queued",
        progress: 0,
        error: null,
        createdAt: stamp,
        updatedAt: stamp,
        startedAt: stamp,
        failCode: fail ? "VISION_JSON_PARSE" : null,
        applied: false,
        fileName: file.name,
        analysisReady: !file.blob,
        analysis: null,
      };
      this.db.jobs.push(job);
      this.save();
      if (file.blob && !fail) enqueueAnalysis(this, job.id, stored.id);
      const result = { jobId: job.id, jobStatus: job.status, file: stored };
      results.push(result);
      hooks?.onFileDone?.(index + 1, files.length, result);
    }
    return results;
  }

  async retryVisionJob(projectId: string, jobId: string) {
    this.ownProject(projectId);
    const job = this.db.jobs.find((item) => item.id === jobId && item.projectId === projectId);
    if (!job) throw new RepositoryError("Job not found", 404);
    const stamp = nowIso();
    job.status = "queued";
    job.progress = 0;
    job.error = null;
    job.failCode = null;
    job.applied = false;
    job.analysisReady = !job.fileId || !uploadedBlobs.has(job.fileId);
    job.analysis = null;
    job.startedAt = stamp;
    job.updatedAt = stamp;
    this.save();
    if (job.fileId && uploadedBlobs.has(job.fileId)) enqueueAnalysis(this, job.id, job.fileId);
    return { jobId: job.id, jobStatus: job.status };
  }

  async getJob(jobId: string) {
    this.currentUser();
    this.tick();
    const job = this.db.jobs.find((item) => item.id === jobId);
    if (!job) throw new RepositoryError("Job not found", 404);
    return publicJob(job);
  }

  async getJobs(ids: string[]) {
    this.currentUser();
    this.tick();
    const wanted = new Set(ids.filter(Boolean).slice(0, 20));
    return this.db.jobs.filter((job) => wanted.has(job.id)).map(publicJob);
  }

  async listRooms(projectId: string, planId: string) {
    this.ownProject(projectId);
    return this.db.rooms.filter((room) => room.planId === planId);
  }

  async updateRoom(projectId: string, planId: string, roomId: string, input: RoomUpdateInput) {
    this.ownProject(projectId);
    const room = this.db.rooms.find((item) => item.id === roomId && item.planId === planId);
    if (!room) throw new RepositoryError("Room not found", 404);
    if (input.name !== undefined) {
      if (!input.name.trim()) throw new RepositoryError("Name required", 400);
      room.name = input.name.trim();
    }
    if (input.areaM2 !== undefined) room.areaM2 = input.areaM2;
    if (input.wallAreaM2 !== undefined) room.wallAreaM2 = input.wallAreaM2;
    if (input.ceilingAreaM2 !== undefined) room.ceilingAreaM2 = input.ceilingAreaM2;
    if (input.openingsAreaM2 !== undefined) room.openingsAreaM2 = input.openingsAreaM2;
    if (input.doorCount !== undefined) room.doorCount = input.doorCount;
    if (input.windowCount !== undefined) room.windowCount = input.windowCount;
    if (input.floorNo !== undefined) room.floorNo = input.floorNo;
    if (input.isBathroom !== undefined) room.isBathroom = input.isBathroom;
    if (input.isExternal !== undefined) room.isExternal = input.isExternal;
    if (input.isMamad !== undefined) room.isMamad = input.isMamad;
    if (input.isKitchen !== undefined) room.isKitchen = input.isKitchen;
    if (input.isStorage !== undefined) room.isStorage = input.isStorage;
    if (input.isHall !== undefined) room.isHall = input.isHall;
    room.dimensions = {
      ...(room.dimensions ?? {}),
      wall_area_m2: room.wallAreaM2,
      ceiling_area_m2: room.ceilingAreaM2,
      openings_area_m2: room.openingsAreaM2,
      door_count: room.doorCount,
      window_count: room.windowCount,
      is_bathroom: room.isBathroom,
      is_external: room.isExternal,
    };
    for (const line of this.db.breakdown) {
      if (line.projectId === projectId && line.roomId === roomId) line.roomName = room.name;
    }
    const project = this.ownProject(projectId);
    project.updatedAt = nowIso();
    this.save();
    return room;
  }

  async listElements(projectId: string, planId: string) {
    this.ownProject(projectId);
    return this.db.elements.filter((element) => element.planId === planId);
  }

  async confirmElement(
    projectId: string,
    planId: string,
    elementId: string,
    input: { action: "accept" | "edit"; corrected_dimensions?: { width_m?: number; height_m?: number } },
  ) {
    this.ownProject(projectId);
    const element = this.db.elements.find((item) => item.id === elementId && item.planId === planId);
    if (!element) throw new RepositoryError("Element not found", 404);
    element.status = "confirm";
    if (input.action === "edit" && input.corrected_dimensions) {
      element.dimensions = { ...(element.dimensions ?? {}), ...input.corrected_dimensions };
    }
    this.save();
  }

  async batchConfirm(projectId: string, planId: string, elementIds: string[]) {
    this.ownProject(projectId);
    const ids = new Set(elementIds);
    for (const element of this.db.elements) {
      if (element.planId === planId && ids.has(element.id)) element.status = "confirm";
    }
    this.save();
  }

  async runCalc(projectId: string) {
    this.ownProject(projectId);
    const stamp = nowIso();
    const job: StoredJob = {
      id: createId(),
      projectId,
      fileId: null,
      type: "calc",
      status: "queued",
      progress: 0,
      error: null,
      createdAt: stamp,
      updatedAt: stamp,
      startedAt: stamp,
      failCode: null,
      applied: false,
      fileName: null,
    };
    this.db.jobs.push(job);
    this.save();
    return { jobId: job.id, jobStatus: job.status };
  }

  async getBoq(projectId: string, query: BoqQuery): Promise<BoqResponse> {
    this.ownProject(projectId);
    const lang = query.lang;
    const rooms = this.roomsForTakeoff(projectId);
    if (rooms.length > 0) {
      const storedKeys = new Set(this.db.boq.filter((item) => item.projectId === projectId).map((item) => item.itemKey));
      const needsStructure =
        !storedKeys.has("concrete_columns") ||
        !storedKeys.has("concrete_beams") ||
        (rooms.some((room) => room.floorNo < 0) && !storedKeys.has("excavation"));
      if (needsStructure) {
        this.materializeCalc(projectId);
        this.save();
      }
    }
    const elements = this.elementsForProject(projectId);
    const ctx = accuracyContext(lang, elements, rooms);
    let lines: BoqLine[] = this.db.boq
      .filter((item) => item.projectId === projectId)
      .sort((a, b) => a.itemNo - b.itemNo)
      .map((item) => toBoqLine(item, lang, ctx));
    const category = query.category && query.category !== "all" ? query.category : null;
    if (category) lines = lines.filter((line) => boqCategory(line.description) === category);
    const search = query.search?.trim().toLowerCase();
    if (search) lines = lines.filter((line) => line.description.toLowerCase().includes(search));
    const sort = query.sort ?? "itemNo";
    const dir = query.dir === "desc" ? -1 : 1;
    lines.sort((a, b) => {
      const left = sort === "quantity" ? a.quantity : sort === "description" ? a.description : a.itemNo;
      const right = sort === "quantity" ? b.quantity : sort === "description" ? b.description : b.itemNo;
      if (typeof left === "number" && typeof right === "number") return (left - right) * dir;
      return String(left).localeCompare(String(right)) * dir;
    });
    const breakdown = this.db.breakdown
      .filter((line) => line.projectId === projectId)
      .map((line) => ({
        roomId: line.roomId,
        roomName: line.roomName,
        floorNo: line.floorNo,
        itemKey: line.itemKey,
        description: boqDescription(line.itemKey, lang),
        unit: boqUnit(line.itemKey, lang),
        quantity: line.quantity,
      }));
    const roomCount = new Set(breakdown.map((line) => line.roomId)).size;
    const confidence =
      elements.length === 0
        ? 0
        : elements.reduce((sum, element) => sum + element.confidenceScore, 0) / elements.length;
    const score = lines.length
      ? Math.round(lines.reduce((sum, line) => sum + line.accuracy.score, 0) / lines.length)
      : Math.round(confidence || 0);
    return {
      boq: lines,
      breakdown,
      roomCount,
      language: lang,
      accuracy: {
        score,
        level: score >= 85 ? "high" : score >= 70 ? "medium" : "low",
        avgElementConfidence: Math.round(confidence),
        roomCount: rooms.length,
        doorCount: elements.filter((element) => element.type === "door").length,
        windowCount: elements.filter((element) => element.type === "window").length,
        columnCount: elements.filter((element) => element.type === "column").length,
        lowConfidenceCount: elements.filter((element) => element.confidenceScore < 70).length,
        contingencyPercent: Math.round((this.rulesFor("SI").waste.contingency ?? 0.06) * 100),
      },
    };
  }

  async updateBoqPrices(projectId: string, items: { id: string; unitPrice: number }[]) {
    this.ownProject(projectId);
    for (const update of items) {
      if (!Number.isFinite(update.unitPrice) || update.unitPrice < 0) {
        throw new RepositoryError("Invalid unit price", 400);
      }
      const row = this.db.boq.find((item) => item.id === update.id && item.projectId === projectId);
      if (!row) throw new RepositoryError("BOQ item not found", 404);
      row.unitPrice = update.unitPrice;
    }
    this.save();
  }

  async downloadExport(projectId: string, type: "pdf" | "excel", lang: Lang) {
    const project = this.ownProject(projectId);
    const boq = await this.getBoq(projectId, { lang });
    if (type === "excel") {
      return { bytes: buildExcel({ project, lang, boq: boq.boq, breakdown: boq.breakdown }), filename: `boq-${projectId}.xlsx` };
    }
    return {
      bytes: await buildPdf({ project, lang, boq: boq.boq, breakdown: boq.breakdown }),
      filename: `boq-${projectId}.pdf`,
    };
  }

  async downloadPlanFile(projectId: string, fileId: string) {
    this.ownProject(projectId);
    const file = this.db.files.find((item) => item.id === fileId && item.projectId === projectId);
    if (!file?.path || file.path.includes("..") || file.path.includes("\0")) {
      throw new RepositoryError("File not found", 404);
    }
    const stored = uploadedBlobs.get(fileId);
    if (stored) {
      return { bytes: stored.bytes, filename: stored.filename, mime: stored.mime };
    }
    const persisted = await loadPlanBlob(fileId);
    if (persisted) {
      uploadedBlobs.set(fileId, persisted);
      return persisted;
    }
    if (typeof fetch === "function") {
      try {
        const response = await fetch(`/api/local-plan?name=${encodeURIComponent(file.originalName)}`);
        if (response.ok) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          const mime = response.headers.get("content-type") || file.mime || "application/pdf";
          const recovered = { bytes, mime, filename: file.originalName };
          uploadedBlobs.set(fileId, recovered);
          void savePlanBlob(fileId, recovered);
          return recovered;
        }
      } catch {
        /* Local corpus lookup is optional. */
      }
    }
    const text = `Kammut test mode\n${file.originalName}\nThese bytes are not an AI reading of the uploaded plan.\n`;
    return { bytes: new TextEncoder().encode(text), filename: `${file.originalName}.notice.txt`, mime: "text/plain" };
  }

  async getSubscription() {
    const user = this.currentUser();
    return this.db.subscriptions.find((item) => item.userId === user.id) ?? null;
  }

  async listUsers() {
    this.requireAdmin();
    return this.db.users.map(publicUser);
  }

  async updateUser(id: string, input: { role: Role }) {
    this.requireAdmin();
    const user = this.db.users.find((item) => item.id === id);
    if (!user) throw new RepositoryError("User not found", 404);
    if (input.role !== "admin" && input.role !== "user") throw new RepositoryError("Invalid role", 400);
    user.role = input.role;
    this.save();
    return publicUser(user);
  }

  async listEngineeringRules() {
    this.requireAdmin();
    return this.db.rules.map(({ id, code, createdAt }) => ({ id, code, createdAt }));
  }

  async uploadEngineeringRules(code: string, jsonText: string) {
    this.requireAdmin();
    const trimmed = code.trim();
    if (!trimmed) throw new RepositoryError("code and JSON file required", 400);
    let parsed: EngineeringRules;
    try {
      parsed = JSON.parse(jsonText) as EngineeringRules;
    } catch {
      throw new RepositoryError("Invalid JSON", 400);
    }
    if (!parsed.concrete || !parsed.blocks || !parsed.waste || !parsed.mamad) {
      throw new RepositoryError("Engineering rules JSON is missing required sections", 400);
    }
    parsed.code = trimmed;
    const existing = this.db.rules.find((rule) => rule.code === trimmed);
    if (existing) existing.jsonConfig = parsed;
    else this.db.rules.push({ id: createId(), code: trimmed, createdAt: nowIso(), jsonConfig: parsed });
    this.save();
  }

  async getEngineeringRules(code: string) {
    this.currentUser();
    return this.db.rules.find((rule) => rule.code === code)?.jsonConfig ?? null;
  }

  private elementsForProject(projectId: string): PlanElement[] {
    const planIds = new Set(this.db.plans.filter((plan) => plan.projectId === projectId).map((plan) => plan.id));
    return this.db.elements.filter((element) => planIds.has(element.planId));
  }
}

function toBoqLine(
  item: MockDatabase["boq"][number],
  lang: Lang,
  ctx: ItemAccuracyContext,
): BoqLine {
  const unitPrice = item.unitPrice;
  return {
    id: item.id,
    itemNo: item.itemNo,
    itemKey: item.itemKey,
    description: boqDescription(item.itemKey, lang),
    descriptionHe: boqDescription(item.itemKey, "he"),
    unit: boqUnit(item.itemKey, lang),
    quantity: item.quantity,
    unitPrice,
    total: unitPrice == null ? null : Math.round(item.quantity * unitPrice * 100) / 100,
    accuracy: buildItemAccuracy(item.itemKey, ctx),
  };
}

function accuracyContext(lang: Lang, elements: PlanElement[], rooms: Room[]): ItemAccuracyContext {
  const avg = (type: string) => {
    const rows = elements.filter((element) => element.type === type);
    if (rows.length === 0) return { detected: 0, avgConfidence: 0 };
    return {
      detected: rows.length,
      avgConfidence: rows.reduce((sum, row) => sum + row.confidenceScore, 0) / rows.length,
    };
  };
  const doors = avg("door");
  const windows = avg("window");
  const columns = avg("column");
  const used = rooms.reduce((sum, room) => sum + (room.doorCount ?? 0), 0);
  const confidence =
    elements.length === 0
      ? 80
      : elements.reduce((sum, element) => sum + element.confidenceScore, 0) / elements.length;
  return {
    lang,
    roomCount: rooms.length,
    avgElementConfidence: confidence,
    contingencyPercent: Math.round((SI_RULES.waste.contingency ?? 0.06) * 100),
    door: {
      detected: doors.detected,
      deduped: doors.detected,
      expected: rooms.filter((room) => !room.isExternal && !room.isHall && !room.isStorage && room.areaM2 > 2).length,
      used,
      source: doors.detected > 0 ? "vision" : "estimated",
      avgConfidence: doors.avgConfidence,
    },
    window: windows,
    column: columns,
  };
}

function roomsFromAnalysis(
  planId: string,
  rooms: NonNullable<StoredJob["analysis"]>["rooms"],
): Room[] {
  return rooms.map((room) => {
    const flags = inferRoomFlags(room.name, room.roomType);
    return {
      id: createId(),
      planId,
      floorNo: room.floor,
      name: room.name,
      areaM2: room.areaM2,
      wallAreaM2: room.wallAreaM2,
      ceilingAreaM2: room.ceilingAreaM2,
      bbox: room.bbox,
      dimensions: {
        room_type: room.roomType,
        area_m2: room.areaM2,
        length_m: room.lengthM,
        width_m: room.widthM,
        wall_area_m2: room.wallAreaM2,
        ceiling_area_m2: room.ceilingAreaM2,
        ceiling_height_m: room.ceilingHeightM,
        door_count: room.doorCount,
        window_count: room.windowCount,
      },
      doorCount: room.doorCount,
      windowCount: room.windowCount,
      doorCountSource: room.doorCount != null ? "vision" : undefined,
      isBathroom: Boolean(room.isBathroom) || flags.isBathroom,
      isExternal: Boolean(room.isExternal) || flags.isExternal,
      isMamad: Boolean(room.isMamad) || flags.isMamad,
      isKitchen: Boolean(room.isKitchen) || flags.isKitchen,
      isStorage: Boolean(room.isStorage) || flags.isStorage,
      isHall: Boolean(room.isHall) || flags.isHall,
    };
  });
}

function synthesizedRooms(planId: string): Room[] {
  return [
    {
      id: createId(),
      planId,
      floorNo: 1,
      name: "סלון",
      areaM2: 22,
      wallAreaM2: 30,
      bbox: [10, 12, 55, 55],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 2,
      doorCountSource: "vision",
      numColumns: 2,
      colWidth: 0.25,
      colDepth: 0.25,
      colHeight: 2.7,
    },
    {
      id: createId(),
      planId,
      floorNo: 1,
      name: "מטבח",
      areaM2: 11,
      wallAreaM2: 18,
      isKitchen: true,
      bbox: [58, 12, 88, 48],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 1,
      doorCountSource: "vision",
    },
    {
      id: createId(),
      planId,
      floorNo: 1,
      name: "חדר רחצה",
      areaM2: 5,
      wallAreaM2: 12,
      isBathroom: true,
      bbox: [58, 52, 80, 82],
      dimensions: { room_type: "room" },
      doorCount: 1,
      windowCount: 0,
      doorCountSource: "vision",
    },
    {
      id: createId(),
      planId,
      floorNo: 1,
      name: "מסדרון",
      areaM2: 6,
      wallAreaM2: 14,
      isHall: true,
      bbox: [18, 58, 52, 74],
      dimensions: { room_type: "hall" },
      doorCount: 0,
      windowCount: 0,
      doorCountSource: "vision",
    },
  ];
}

function elementsFromOpenings(
  planId: string,
  rooms: Room[],
  openings: NonNullable<StoredJob["analysis"]>["openings"],
): PlanElement[] {
  return (openings ?? []).map((opening) => ({
    id: createId(),
    planId,
    roomId: rooms.find((room) => room.name === opening.roomName)?.id ?? null,
    type: opening.type,
    geometry: { bbox: opening.bbox },
    dimensions: { width_m: opening.widthM, height_m: opening.heightM },
    confidenceScore: opening.confidenceScore,
    status: opening.confidenceScore >= 80 ? "auto" : "confirm",
  }));
}

function synthesizedElements(planId: string, roomId: string | null): PlanElement[] {
  return [
    {
      id: createId(),
      planId,
      roomId,
      type: "door",
      geometry: { bbox: [20, 30, 55, 78] },
      dimensions: null,
      confidenceScore: 86,
      status: "auto",
    },
    {
      id: createId(),
      planId,
      roomId,
      type: "window",
      geometry: { bbox: [80, 24, 130, 60] },
      dimensions: null,
      confidenceScore: 74,
      status: "manual",
    },
    {
      id: createId(),
      planId,
      roomId,
      type: "column",
      geometry: { bbox: [140, 90, 175, 130] },
      dimensions: null,
      confidenceScore: 61,
      status: "manual",
    },
  ];
}
