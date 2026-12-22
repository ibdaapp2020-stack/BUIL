import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-local/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "e2e/**",
    "tests/**",
    "playwright.config.ts",
    "playwright.local.config.ts",
    "test-results/**",
    "frontend/**",
    "backend/**",
    "shared/**",
    "flutter/**",
    "legacy/**",
    "scripts/**",
  ]),
]);

export default eslintConfig;
