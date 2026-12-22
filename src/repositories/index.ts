import { DATA_MODE, DATA_SOURCE, type DataMode } from "@/config/env";
import { ApiRepository } from "@/repositories/api/api-repository";
import { FirebaseRepository, prepareFirebaseRepository } from "@/repositories/firebase/firebase-repository";
import { browserStore, MockRepository } from "@/repositories/mock/mock-repository";
import type { AppRepository } from "@/repositories/repository";

let singleton: AppRepository | null = null;

export async function prepareRepository(): Promise<void> {
  if (DATA_MODE === "firebase") await prepareFirebaseRepository();
}

export function getRepository(): AppRepository {
  if (DATA_MODE === "live" && process.env.NEXT_PUBLIC_ALLOW_LIVE !== "true") {
    throw new Error("LIVE mode is disabled. Use mock or local.");
  }
  if (!singleton) {
    singleton =
      DATA_MODE === "firebase" ? new FirebaseRepository() : DATA_SOURCE === "api" ? new ApiRepository() : new MockRepository(browserStore());
  }
  return singleton;
}

export function repositoryMode(): DataMode {
  return DATA_MODE;
}
