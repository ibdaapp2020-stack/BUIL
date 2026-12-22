import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { KeyValueStore } from "@/repositories/mock/mock-repository";

export const FIREBASE_DB_KEY = "kammut.mock.db";

function workspaceDoc() {
  return doc(getFirebaseDb(), "kammut", "workspace");
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
let pendingPayload: string | null = null;
let persistChain = Promise.resolve();

export class FirestoreStore implements KeyValueStore {
  private readonly memory = new Map<string, string>();

  getItem(key: string): string | null {
    if (this.memory.has(key)) return this.memory.get(key) ?? null;
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  }

  setItem(key: string, value: string): void {
    this.memory.set(key, value);
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    if (key === FIREBASE_DB_KEY) queuePersist(value);
  }

  removeItem(key: string): void {
    this.memory.delete(key);
    if (typeof window !== "undefined") window.localStorage.removeItem(key);
  }

  replaceDb(payload: string): void {
    this.memory.set(FIREBASE_DB_KEY, payload);
    if (typeof window !== "undefined") window.localStorage.setItem(FIREBASE_DB_KEY, payload);
  }
}

export const firebaseStore = new FirestoreStore();

function queuePersist(payload: string): void {
  pendingPayload = payload;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const next = pendingPayload;
    pendingPayload = null;
    if (next) persistChain = persistChain.then(() => writeWorkspace(next)).catch(() => undefined);
  }, 200);
}

async function writeWorkspace(payload: string): Promise<void> {
  await setDoc(workspaceDoc(), { payload, updatedAt: new Date().toISOString() });
}

export async function hydrateFirestoreStore(): Promise<void> {
  const snapshot = await getDoc(workspaceDoc());
  const remote = snapshot.exists() ? snapshot.data()?.payload : null;
  if (typeof remote === "string" && remote.length > 0) {
    firebaseStore.replaceDb(remote);
    return;
  }
  const local = typeof window === "undefined" ? null : window.localStorage.getItem(FIREBASE_DB_KEY);
  if (local) {
    firebaseStore.replaceDb(local);
    await writeWorkspace(local);
  }
}

export async function flushFirestoreStore(): Promise<void> {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  const next = pendingPayload;
  pendingPayload = null;
  if (next) persistChain = persistChain.then(() => writeWorkspace(next));
  await persistChain;
}
