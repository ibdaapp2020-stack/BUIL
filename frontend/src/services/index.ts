import { DATA_SOURCE } from "@/config/env";
import { ApiRepository } from "@/services/api/api-repository";
import { browserStore, MockRepository } from "@/services/mock/mock-repository";
import type { AppRepository } from "@/services/repository";

let singleton: AppRepository | null = null;

export function getRepository(): AppRepository {
  if (!singleton) {
    singleton = DATA_SOURCE === "api" ? new ApiRepository() : new MockRepository(browserStore());
  }
  return singleton;
}

export function repositoryMode(): "mock" | "api" {
  return DATA_SOURCE;
}
