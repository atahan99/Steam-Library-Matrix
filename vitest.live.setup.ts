import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, beforeAll } from "vitest"

// The shared Steam store throttle keeps its state in SQLite: give each live test file a
// migrated temp database instead of the real one.
const tempDir = mkdtempSync(path.join(tmpdir(), "slm-live-"))
process.env.DATABASE_URL = `file:${path.join(tempDir, "live.db")}`

beforeAll(async () => {
  const { runMigrations } = await import("@/lib/db/migrate")
  await runMigrations()
})

afterAll(async () => {
  const { closeDb } = await import("@/lib/db/client")
  await closeDb()
  rmSync(tempDir, { recursive: true, force: true })
})
