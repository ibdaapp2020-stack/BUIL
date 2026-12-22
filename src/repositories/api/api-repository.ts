import { API_BASE_URL } from "@/config/env";
import { RepositoryError, type AppRepository, type UploadHooks } from "@/repositories/repository";
import type {
  AuthSession,
  BoqQuery,
  BoqResponse,
  EngineeringRuleSummary,
  EngineeringRules,
  Job,
  Lang,
  Plan,
  PlanElement,
  PlanFile,
  Project,
  ProjectQuery,
  Role,
  Room,
  SubscriptionInfo,
  UploadInput,
  UploadResult,
  User,
} from "@/types/domain";

const TOKEN_KEY = "token";

function token(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function saveToken(value: string | null): void {
  if (typeof window === "undefined") return;
  if (value) localStorage.setItem(TOKEN_KEY, value);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", "application/json");
  const current = token();
  if (current) headers.set("Authorization", `Bearer ${current}`);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch (error) {
    throw new RepositoryError(error instanceof Error ? error.message : "Cannot reach server", 0);
  }
  if (response.status === 204) return {} as T;
  const text = await response.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new RepositoryError(`Server returned non-JSON (${response.status})`, response.status);
    }
  }
  if (!response.ok) {
    const message =
      parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as { error?: unknown }).error)
        : `Request failed (${response.status})`;
    throw new RepositoryError(message, response.status);
  }
  return parsed as T;
}

function sortProjects(projects: Project[], query?: ProjectQuery): Project[] {
  const search = query?.search?.trim().toLowerCase() ?? "";
  let rows = projects.filter((project) => project.deletedAt == null);
  if (search) {
    rows = rows.filter((project) => `${project.title} ${project.address ?? ""}`.toLowerCase().includes(search));
  }
  const sort = query?.sort ?? "createdAt";
  const dir = query?.dir ?? "desc";
  return [...rows].sort((a, b) => {
    const cmp = String(a[sort] ?? "").localeCompare(String(b[sort] ?? ""), undefined, { numeric: true });
    return dir === "asc" ? cmp : -cmp;
  });
}

export class ApiRepository implements AppRepository {
  async login(input: { email: string; password: string }): Promise<AuthSession> {
    const data = await request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
    saveToken(data.token);
    return data;
  }

  async register(input: { name: string; email: string; password: string }): Promise<AuthSession> {
    const data = await request<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    saveToken(data.token);
    return data;
  }

  async me(): Promise<User> {
    const data = await request<User>("/auth/me");
    return data;
  }

  async logout(): Promise<void> {
    try {
      await request("/auth/logout", { method: "POST", body: "{}" });
    } catch {
      /* Match the Flutter client: local logout still proceeds. */
    }
    saveToken(null);
  }

  async restoreSession(): Promise<User | null> {
    if (!token()) return null;
    try {
      return await this.me();
    } catch {
      saveToken(null);
      return null;
    }
  }

  async listProjects(query?: ProjectQuery): Promise<Project[]> {
    const data = await request<{ projects?: Project[] }>("/projects");
    return sortProjects(data.projects ?? [], query);
  }

  async getProject(id: string) {
    return request<{ project: Project; plans: Plan[]; files: PlanFile[] }>(`/projects/${id}`);
  }

  async createProject(input: { title: string; language: string; address?: string }) {
    return request<{ project: Project }>("/projects", { method: "POST", body: JSON.stringify(input) });
  }

  async updateProject(id: string, input: { title: string; address?: string }) {
    return request<{ project: Project }>(`/projects/${id}`, { method: "PUT", body: JSON.stringify(input) });
  }

  async deleteProject(id: string) {
    await request(`/projects/${id}`, { method: "DELETE" });
  }

  async uploadFiles(projectId: string, files: UploadInput[], hooks?: UploadHooks): Promise<UploadResult[]> {
    const results: UploadResult[] = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (!file?.blob) throw new RepositoryError("API upload requires the original file", 400);
      hooks?.onFileStart?.(index + 1, files.length);
      const body = new FormData();
      body.append("file", file.blob, file.name);
      const data = await request<{ jobId: string; jobStatus: Job["status"]; file: PlanFile }>(
        `/projects/${projectId}/upload`,
        { method: "POST", body },
      );
      const result = { jobId: data.jobId, jobStatus: data.jobStatus, file: data.file };
      results.push(result);
      hooks?.onFileDone?.(index + 1, files.length, result);
    }
    return results;
  }

  async retryVisionJob(projectId: string, jobId: string) {
    return request<{ jobId: string; jobStatus: string }>(`/projects/${projectId}/jobs/${jobId}/retry`, {
      method: "POST",
      body: "{}",
    });
  }

  async getJob(jobId: string): Promise<Job> {
    return request<Job>(`/jobs/${jobId}`);
  }

  async getJobs(ids: string[]): Promise<Job[]> {
    const clean = ids.filter(Boolean).slice(0, 20);
    if (clean.length === 0) return [];
    const data = await request<{ jobs?: Job[] }>(`/jobs?ids=${encodeURIComponent(clean.join(","))}`);
    return data.jobs ?? [];
  }

  async listRooms(projectId: string, planId: string): Promise<Room[]> {
    const data = await request<{ rooms?: Room[] }>(`/projects/${projectId}/plan/${planId}/rooms`);
    return (data.rooms ?? []).map(normalizeRoom);
  }

  async updateRoom(projectId: string, planId: string, roomId: string, input: import("@/types/domain").RoomUpdateInput) {
    const data = await request<{ room: Room }>(`/projects/${projectId}/plan/${planId}/rooms/${roomId}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return normalizeRoom(data.room);
  }

  async listElements(projectId: string, planId: string): Promise<PlanElement[]> {
    const data = await request<{ elements?: PlanElement[] }>(
      `/projects/${projectId}/plan/${planId}/elements`,
    );
    return data.elements ?? [];
  }

  async confirmElement(
    projectId: string,
    planId: string,
    elementId: string,
    input: { action: "accept" | "edit"; corrected_dimensions?: { width_m?: number; height_m?: number } },
  ) {
    await request(`/projects/${projectId}/plan/${planId}/elements/${elementId}/confirm`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  async batchConfirm(projectId: string, planId: string, elementIds: string[]) {
    await request(`/projects/${projectId}/plan/${planId}/elements/batch-confirm`, {
      method: "POST",
      body: JSON.stringify({ elementIds }),
    });
  }

  async runCalc(projectId: string) {
    return request<{ jobId: string; jobStatus: string }>(`/projects/${projectId}/calc/run`, {
      method: "POST",
      body: "{}",
    });
  }

  async getBoq(projectId: string, query: BoqQuery): Promise<BoqResponse> {
    const data = await request<BoqResponse>(`/projects/${projectId}/boq?lang=${query.lang}`);
    let boq = data.boq ?? [];
    if (query.category && query.category !== "all") {
      const { boqCategory } = await import("@/utils/boq");
      boq = boq.filter((line) => boqCategory(line.description) === query.category);
    }
    const search = query.search?.trim().toLowerCase();
    if (search) boq = boq.filter((line) => line.description.toLowerCase().includes(search));
    const dir = query.dir === "desc" ? -1 : 1;
    const sort = query.sort ?? "itemNo";
    boq = [...boq].sort((a, b) => {
      const left = sort === "quantity" ? a.quantity : sort === "description" ? a.description : a.itemNo;
      const right = sort === "quantity" ? b.quantity : sort === "description" ? b.description : b.itemNo;
      if (typeof left === "number" && typeof right === "number") return (left - right) * dir;
      return String(left).localeCompare(String(right)) * dir;
    });
    return { ...data, boq };
  }

  async updateBoqPrices(projectId: string, items: { id: string; unitPrice: number }[]) {
    await request(`/projects/${projectId}/boq/prices`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    });
  }

  async downloadExport(projectId: string, type: "pdf" | "excel", lang: Lang) {
    const path = type === "excel" ? `/projects/${projectId}/export/excel` : `/projects/${projectId}/export/pdf`;
    const headers = new Headers();
    const current = token();
    if (current) headers.set("Authorization", `Bearer ${current}`);
    headers.set("Accept", type === "excel" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf");
    const response = await fetch(`${API_BASE_URL}${path}?lang=${lang}`, { headers });
    if (!response.ok) {
      let message = `Export failed (${response.status})`;
      try {
        const body = (await response.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        /* keep status message */
      }
      throw new RepositoryError(message, response.status);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === 0) throw new RepositoryError("Export returned empty file", 502);
    return { bytes, filename: `boq-${projectId}.${type === "excel" ? "xlsx" : "pdf"}` };
  }

  async downloadPlanFile(projectId: string, fileId: string) {
    const headers = new Headers();
    const current = token();
    if (current) headers.set("Authorization", `Bearer ${current}`);
    const response = await fetch(`${API_BASE_URL}/projects/${projectId}/files/${fileId}/content`, { headers });
    if (!response.ok) throw new RepositoryError(`File download failed (${response.status})`, response.status);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const disposition = response.headers.get("content-disposition") ?? "";
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    const plain = /filename=\"?([^\";]+)\"?/i.exec(disposition);
    const filename = decodeURIComponent(encoded?.[1] ?? plain?.[1] ?? "plan");
    return { bytes, filename, mime: response.headers.get("content-type") ?? "application/octet-stream" };
  }

  async getSubscription(): Promise<SubscriptionInfo | null> {
    const data = await request<{ subscription: SubscriptionInfo | null }>("/subscriptions/me");
    return data.subscription;
  }

  async listUsers(): Promise<User[]> {
    const data = await request<{ users?: User[] }>("/admin/users");
    return data.users ?? [];
  }

  async updateUser(id: string, input: { role: Role }): Promise<User> {
    const data = await request<{ user: User }>(`/admin/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
    return data.user;
  }

  async listEngineeringRules(): Promise<EngineeringRuleSummary[]> {
    const data = await request<{ rules?: EngineeringRuleSummary[] }>("/admin/engineering_rules");
    return data.rules ?? [];
  }

  async uploadEngineeringRules(code: string, jsonText: string): Promise<void> {
    const body = new FormData();
    body.append("code", code);
    body.append("file", new Blob([jsonText], { type: "application/json" }), `${code}.json`);
    await request("/admin/engineering_rules", { method: "POST", body });
  }

  async getEngineeringRules(): Promise<EngineeringRules | null> {
    return null;
  }
}

function normalizeRoom(room: Room): Room {
  const raw = room as Room & { area_m2?: number; wall_area_m2?: number };
  const dims = (room.dimensions ?? {}) as Record<string, unknown>;
  const wallFromDims = Number(dims.wall_area_m2 ?? 0);
  return {
    ...room,
    areaM2: Number(raw.areaM2 ?? raw.area_m2 ?? 0),
    wallAreaM2: Number(raw.wallAreaM2 ?? raw.wall_area_m2 ?? (wallFromDims > 0 ? wallFromDims : 0)),
    ceilingAreaM2: room.ceilingAreaM2 ?? (Number(dims.ceiling_area_m2 ?? 0) || undefined),
    openingsAreaM2: room.openingsAreaM2 ?? (Number(dims.openings_area_m2 ?? 0) || undefined),
    doorCount: room.doorCount ?? (dims.door_count == null ? undefined : Number(dims.door_count)),
    windowCount: room.windowCount ?? (dims.window_count == null ? undefined : Number(dims.window_count)),
    isBathroom: room.isBathroom ?? dims.is_bathroom === true,
    isExternal: room.isExternal ?? dims.is_external === true,
    isMamad: room.isMamad ?? dims.is_mamad === true,
    isKitchen: room.isKitchen ?? dims.is_kitchen === true,
    bbox: Array.isArray(room.bbox) ? room.bbox.map(Number) : room.bbox,
  };
}

export type ApiUploadInput = UploadInput & { blob: Blob };
