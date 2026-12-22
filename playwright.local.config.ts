import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "local-database.spec.ts",
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3010",
    locale: "he-IL",
  },
  webServer: {
    command: "npx next dev --port 3010",
    url: "http://127.0.0.1:3010",
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_DATA_SOURCE: "local",
      NEXT_PUBLIC_API_BASE_URL: "/api",
      NEXT_DIST_DIR: ".next-local",
      VISION_TEST_MODE: "true",
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
});
