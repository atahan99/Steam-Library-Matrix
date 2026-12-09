import { beforeEach, describe, expect, it, vi } from "vitest"

const ping = vi.fn()

vi.mock("@/lib/db/client", () => ({
  prepareDbEnv: async () => {},
  isDbConfiguredAtRuntime: async () => true,
  getRawSqlite: () => ({ prepare: () => ({ get: ping }) }),
}))
vi.mock("@/lib/steam/steam-api", () => ({ isSteamApiKeyConfigured: () => true }))

import { GET } from "@/app/api/health/route"

describe("GET /api/health", () => {
  beforeEach(() => {
    ping.mockReset()
  })

  it("answers 200 and ok while the database responds, however often it is called", async () => {
    for (let i = 0; i < 70; i++) {
      const res = await GET()
      expect(res.status).toBe(200)
    }
    expect(await (await GET()).json()).toEqual({ ok: true, db: "ok", steamApiKey: "ok" })
  })

  it("answers 503 and ok: false when the database ping throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    ping.mockImplementation(() => {
      throw new Error("unable to open database file")
    })
    const res = await GET()
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ ok: false, db: "error", steamApiKey: "ok" })
  })
})
