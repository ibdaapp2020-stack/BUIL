import {
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase/client";
import { MockRepository } from "@/repositories/mock/mock-repository";
import type { AppRepository, UploadHooks } from "@/repositories/repository";
import type {
  BoqQuery,
  Lang,
  ProjectQuery,
  Role,
  RoomUpdateInput,
  UploadInput,
} from "@/types/domain";
import { firebaseStore, flushFirestoreStore, hydrateFirestoreStore } from "@/repositories/firebase/firestore-store";

let innerPromise: Promise<MockRepository> | null = null;

async function ensureAnonymous(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth.currentUser) return;
  await signInAnonymously(auth);
}

async function prepareInner(): Promise<MockRepository> {
  await ensureAnonymous();
  await hydrateFirestoreStore();
  return new MockRepository(firebaseStore);
}

function inner(): Promise<MockRepository> {
  if (!innerPromise) {
    innerPromise = prepareInner().catch((error) => {
      innerPromise = null;
      throw error;
    });
  }
  return innerPromise;
}

async function syncFirebaseUser(email: string, password: string, createIfMissing: boolean): Promise<void> {
  const auth = getFirebaseAuth();
  try {
    await signInWithEmailAndPassword(auth, email, password);
    return;
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    if (createIfMissing && (code === "auth/user-not-found" || code === "auth/invalid-credential" || code === "auth/invalid-login-credentials")) {
      try {
        await createUserWithEmailAndPassword(auth, email, password);
        return;
      } catch (createError) {
        const createCode = typeof createError === "object" && createError && "code" in createError ? String(createError.code) : "";
        if (createCode === "auth/email-already-in-use") {
          await signInWithEmailAndPassword(auth, email, password);
          return;
        }
        if (createCode === "auth/operation-not-allowed" || createCode === "auth/configuration-not-found") {
          await ensureAnonymous();
          return;
        }
        throw createError;
      }
    }
    if (code === "auth/operation-not-allowed" || code === "auth/configuration-not-found" || code === "auth/admin-restricted-operation") {
      await ensureAnonymous();
      return;
    }
    throw error;
  }
}

export async function prepareFirebaseRepository(): Promise<void> {
  await inner();
}

export class FirebaseRepository implements AppRepository {
  async login(input: { email: string; password: string }) {
    const repo = await inner();
    const session = await repo.login(input);
    await syncFirebaseUser(input.email.trim(), input.password, true);
    await flushFirestoreStore();
    return session;
  }

  async register(input: { name: string; email: string; password: string }) {
    const repo = await inner();
    const session = await repo.register(input);
    await syncFirebaseUser(input.email.trim().toLowerCase(), input.password, true);
    await flushFirestoreStore();
    return session;
  }

  async me() {
    return (await inner()).me();
  }

  async logout() {
    await (await inner()).logout();
    await flushFirestoreStore();
    const auth = getFirebaseAuth();
    await signOut(auth);
    innerPromise = prepareInner();
    await innerPromise;
  }

  async restoreSession() {
    return (await inner()).restoreSession();
  }

  async listProjects(query?: ProjectQuery) {
    return (await inner()).listProjects(query);
  }

  async getProject(id: string) {
    return (await inner()).getProject(id);
  }

  async createProject(input: { title: string; language: string; address?: string }) {
    const result = await (await inner()).createProject(input);
    await flushFirestoreStore();
    return result;
  }

  async updateProject(id: string, input: { title: string; address?: string }) {
    const result = await (await inner()).updateProject(id, input);
    await flushFirestoreStore();
    return result;
  }

  async deleteProject(id: string) {
    await (await inner()).deleteProject(id);
    await flushFirestoreStore();
  }

  async uploadFiles(projectId: string, files: UploadInput[], hooks?: UploadHooks) {
    const result = await (await inner()).uploadFiles(projectId, files, hooks);
    await flushFirestoreStore();
    return result;
  }

  async retryVisionJob(projectId: string, jobId: string) {
    return (await inner()).retryVisionJob(projectId, jobId);
  }

  async getJob(jobId: string) {
    return (await inner()).getJob(jobId);
  }

  async getJobs(ids: string[]) {
    return (await inner()).getJobs(ids);
  }

  async listRooms(projectId: string, planId: string) {
    return (await inner()).listRooms(projectId, planId);
  }

  async updateRoom(projectId: string, planId: string, roomId: string, input: RoomUpdateInput) {
    const result = await (await inner()).updateRoom(projectId, planId, roomId, input);
    await flushFirestoreStore();
    return result;
  }

  async listElements(projectId: string, planId: string) {
    return (await inner()).listElements(projectId, planId);
  }

  async confirmElement(
    projectId: string,
    planId: string,
    elementId: string,
    input: { action: "accept" | "edit"; corrected_dimensions?: { width_m?: number; height_m?: number } },
  ) {
    await (await inner()).confirmElement(projectId, planId, elementId, input);
    await flushFirestoreStore();
  }

  async batchConfirm(projectId: string, planId: string, elementIds: string[]) {
    await (await inner()).batchConfirm(projectId, planId, elementIds);
    await flushFirestoreStore();
  }

  async runCalc(projectId: string) {
    const result = await (await inner()).runCalc(projectId);
    await flushFirestoreStore();
    return result;
  }

  async getBoq(projectId: string, query: BoqQuery) {
    return (await inner()).getBoq(projectId, query);
  }

  async updateBoqPrices(projectId: string, items: { id: string; unitPrice: number }[]) {
    await (await inner()).updateBoqPrices(projectId, items);
    await flushFirestoreStore();
  }

  async downloadExport(projectId: string, type: "pdf" | "excel", lang: Lang) {
    return (await inner()).downloadExport(projectId, type, lang);
  }

  async downloadPlanFile(projectId: string, fileId: string) {
    return (await inner()).downloadPlanFile(projectId, fileId);
  }

  async getSubscription() {
    return (await inner()).getSubscription();
  }

  async listUsers() {
    return (await inner()).listUsers();
  }

  async updateUser(id: string, input: { role: Role }) {
    const result = await (await inner()).updateUser(id, input);
    await flushFirestoreStore();
    return result;
  }

  async listEngineeringRules() {
    return (await inner()).listEngineeringRules();
  }

  async uploadEngineeringRules(code: string, jsonText: string) {
    await (await inner()).uploadEngineeringRules(code, jsonText);
    await flushFirestoreStore();
  }

  async getEngineeringRules(code: string) {
    return (await inner()).getEngineeringRules(code);
  }
}
