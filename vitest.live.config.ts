import path from "node:path"
import { defineConfig } from "vitest/config"

// Live tests hit real Steam endpoints; run them on purpose with `pnpm test:denuvo:live`.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/lib/**/*.live.test.ts"],
    setupFiles: ["./vitest.live.setup.ts"],
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
