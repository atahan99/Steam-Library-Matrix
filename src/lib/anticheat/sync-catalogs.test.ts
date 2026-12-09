import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db/anticheat-catalog", () => ({
  getAnticheatCatalogStats: vi.fn(),
  isAnticheatCatalogStale: vi.fn(() => false),
  replaceAwacyCatalog: vi.fn(),
  replaceLevvvelCatalog: vi.fn(),
}))
vi.mock("@/lib/db/denuvo-catalog", () => ({
  getDenuvoCatalogStats: vi.fn(async () => ({ count: 0, complete: false })),
}))
vi.mock("@/lib/db/refresh-log", () => ({
  startRefreshLog: vi.fn(async () => 1),
  finishRefreshLog: vi.fn(),
}))
vi.mock("@/lib/anticheat/anticheat-client", () => ({
  fetchAwacyGamesRaw: vi.fn(),
  fetchLevvvelKernelGames: vi.fn(),
  refreshAntiCheatCaches: vi.fn(),
}))

import {
  fetchAwacyGamesRaw,
  fetchLevvvelKernelGames,
} from "@/lib/anticheat/anticheat-client"
import { syncAnticheatCatalogs } from "@/lib/anticheat/sync-catalogs"
import {
  getAnticheatCatalogStats,
  replaceAwacyCatalog,
  replaceLevvvelCatalog,
} from "@/lib/db/anticheat-catalog"
import { finishRefreshLog } from "@/lib/db/refresh-log"

const STEAMID = "76561190000000001"

const emptyDatabase = () => {
  vi.mocked(getAnticheatCatalogStats).mockResolvedValue({
    awacy: { source: "awacy", rowCount: 0, complete: false },
    levvvel: { source: "levvvel", rowCount: 0, complete: false },
  })
  vi.mocked(fetchAwacyGamesRaw).mockResolvedValue({ entries: [{}] } as never)
  vi.mocked(replaceAwacyCatalog).mockResolvedValue({ count: 1, lastSyncedAt: "2026-01-01" })
  vi.mocked(fetchLevvvelKernelGames).mockResolvedValue({ rows: [], complete: true })
  vi.mocked(replaceLevvvelCatalog).mockResolvedValue({ count: 0, lastSyncedAt: "2026-01-01" })
}

describe("syncAnticheatCatalogs", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it("skips Levvvel and still finishes when SLM_ENABLE_LEVVVEL is off", async () => {
    vi.stubEnv("SLM_ENABLE_LEVVVEL", "")
    emptyDatabase()

    const result = await syncAnticheatCatalogs(STEAMID)

    expect(fetchLevvvelKernelGames).not.toHaveBeenCalled()
    expect(replaceLevvvelCatalog).not.toHaveBeenCalled()
    // What the anticheat_catalog job step needs to call the job done.
    expect(result.awacyError).toBeUndefined()
    expect(result.levvvelError).toBeUndefined()
    expect(result.levvvelComplete).toBe(true)
    expect(finishRefreshLog).toHaveBeenCalledWith(1, "success", "awacy=1")
  })

  it("fetches Levvvel when SLM_ENABLE_LEVVVEL=true", async () => {
    vi.stubEnv("SLM_ENABLE_LEVVVEL", "true")
    emptyDatabase()

    await syncAnticheatCatalogs(STEAMID)

    expect(fetchLevvvelKernelGames).toHaveBeenCalledOnce()
  })
})
