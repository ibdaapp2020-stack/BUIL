import path from "path";
import type { NextConfig } from "next";

const workspaceRoot = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  allowedDevOrigins: ["127.0.0.1"],
  transpilePackages: ["@kammut/shared"],
  outputFileTracingRoot: workspaceRoot,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: workspaceRoot,
    resolveAlias: {
      "@kammut/shared": "./shared/src/index.ts",
      "@kammut/shared/constants/SI.json": "./shared/src/constants/SI.json",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
