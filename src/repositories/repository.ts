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

export interface UploadHooks {
  onFileStart?: (index: number, total: number) => void;
  onFileDone?: (index: number, total: number, result: UploadResult) => void;
}

export interface AppRepository {
  login(input: { email: string; password: string }): Promise<AuthSession>;
  register(input: { name: string; email: string; password: string }): Promise<AuthSession>;
  me(): Promise<User>;
  logout(): Promise<void>;
  restoreSession(): Promise<User | null>;

  listProjects(query?: ProjectQuery): Promise<Project[]>;
  getProject(id: string): Promise<{ project: Project; plans: Plan[]; files: PlanFile[] }>;
  createProject(input: { title: string; language: string; address?: string }): Promise<{ project: Project }>;
  updateProject(id: string, input: { title: string; address?: string }): Promise<{ project: Project }>;
  deleteProject(id: string): Promise<void>;

  uploadFiles(projectId: string, files: UploadInput[], hooks?: UploadHooks): Promise<UploadResult[]>;
  retryVisionJob(projectId: string, jobId: string): Promise<{ jobId: string; jobStatus: string }>;
  getJob(jobId: string): Promise<Job>;
  getJobs(ids: string[]): Promise<Job[]>;

  listRooms(projectId: string, planId: string): Promise<Room[]>;
  updateRoom(projectId: string, planId: string, roomId: string, input: import("@/types/domain").RoomUpdateInput): Promise<Room>;
  listElements(projectId: string, planId: string): Promise<PlanElement[]>;
  confirmElement(
    projectId: string,
    planId: string,
    elementId: string,
    input: { action: "accept" | "edit"; corrected_dimensions?: { width_m?: number; height_m?: number } },
  ): Promise<void>;
  batchConfirm(projectId: string, planId: string, elementIds: string[]): Promise<void>;

  runCalc(projectId: string): Promise<{ jobId: string; jobStatus: string }>;
  getBoq(projectId: string, query: BoqQuery): Promise<BoqResponse>;
  updateBoqPrices(projectId: string, items: { id: string; unitPrice: number }[]): Promise<void>;

  downloadExport(
    projectId: string,
    type: "pdf" | "excel",
    lang: Lang,
  ): Promise<{ bytes: Uint8Array; filename: string }>;
  downloadPlanFile(projectId: string, fileId: string): Promise<{ bytes: Uint8Array; filename: string; mime?: string }>;

  getSubscription(): Promise<SubscriptionInfo | null>;
  listUsers(): Promise<User[]>;
  updateUser(id: string, input: { role: Role }): Promise<User>;
  listEngineeringRules(): Promise<EngineeringRuleSummary[]>;
  uploadEngineeringRules(code: string, jsonText: string): Promise<void>;
  getEngineeringRules(code: string): Promise<EngineeringRules | null>;
}

export class RepositoryError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "RepositoryError";
  }
}
