import { afterEach, describe, expect, it, vi } from "vitest"
import { runEnrichmentJobStep } from "@/lib/jobs/run-step"

vi.mock("@/lib/enrichment/resolve-enrichment-appids", () => ({
  resolveAppidsForSource: vi.fn(),
}))

vi.mock("@/lib/jobs/steps/protondb-step", () => ({
  runProtonDbBatch: vi.fn(),
}))

vi.mock("@/lib/jobs/batch-config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/jobs/batch-config")>()
  return {
    ...actual,
    getProtonDbBatch: () => 50,
    getProtonDbConcurrency: () => 10,
  }
})

vi.mock("@/lib/steam/sync-wishlist", () => ({ syncSteamWishlist: vi.fn() }))
vi.mock("@/lib/anticheat/sync-catalogs", () => ({ syncAnticheatCatalogs: vi.fn() }))
vi.mock("@/lib/enrichment/anticheat", () => ({
  ensureAnticheatCatalogsReady: vi.fn().mockResolvedValue({ ready: true }),
  loadAnticheatEnrichContext: vi.fn().mockResolvedValue({}),
}))
vi.mock("@/lib/jobs/steps/anticheat-step", () => ({ runAnticheatBatch: vi.fn() }))

const denuvoMeta = vi.hoisted(() => ({ rows: [] as unknown[] }))
vi.mock("@/lib/db/client", () => ({
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => denuvoMeta.rows }) }),
  }),
}))

import { syncAnticheatCatalogs } from "@/lib/anticheat/sync-catalogs"
import { resolveAppidsForSource } from "@/lib/enrichment/resolve-enrichment-appids"
import { runAnticheatBatch } from "@/lib/jobs/steps/anticheat-step"
import { runProtonDbBatch } from "@/lib/jobs/steps/protondb-step"
import { syncSteamWishlist } from "@/lib/steam/sync-wishlist"

const mockedResolveAppidsForSource = vi.mocked(resolveAppidsForSource)
const mockedRunProtonDbBatch = vi.mocked(runProtonDbBatch)

describe("runEnrichmentJobStep protondb cursor", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("resumes with cursor progress until the library is complete", async () => {
    const appids = Array.from({ length: 50 }, (_, i) => i + 1)
    mockedResolveAppidsForSource.mockResolvedValue(appids)
    mockedRunProtonDbBatch
      .mockResolvedValueOnce({
        checked: 40,
        updated: 32,
        failed: 8,
        processed: 40,
      })
      .mockResolvedValueOnce({
        checked: 10,
        updated: 8,
        failed: 2,
        processed: 10,
      })

    const deadlineMs = Date.now() + 50_000

    const first = await runEnrichmentJobStep({
      steamid: "76561198000000000",
      kind: "protondb",
      payload: { force: true },
      deadlineMs,
    })

    expect(first.done).toBe(false)
    expect(first.payload.cursor).toBe(40)
    expect(first.payload.appids).toEqual(appids)
    expect(first.progress.message).toBe("ProtonDB 40/50")
    expect(first.progress.checked).toBe(40)
    expect(first.progress.updated).toBe(32)
    expect(first.progress.failed).toBe(8)
    expect(first.progress.total).toBe(50)

    const second = await runEnrichmentJobStep({
      steamid: "76561198000000000",
      kind: "protondb",
      payload: first.payload,
      deadlineMs,
    })

    expect(second.done).toBe(true)
    expect(second.payload.cursor).toBe(50)
    expect(second.progress.message).toBe("ProtonDB refresh completed")
    expect(second.progress.checked).toBe(50)
    expect(second.progress.updated).toBe(40)
    expect(second.progress.failed).toBe(10)
    expect(mockedResolveAppidsForSource).toHaveBeenCalledTimes(1)
    expect(mockedRunProtonDbBatch).toHaveBeenNthCalledWith(
      1,
      appids,
      0,
      50,
      deadlineMs,
      true,
      10
    )
    expect(mockedRunProtonDbBatch).toHaveBeenNthCalledWith(
      2,
      appids,
      40,
      50,
      deadlineMs,
      true,
      10
    )
  })

  it("skips resolve when appids are already stored on the payload", async () => {
    const appids = [100, 200]
    mockedRunProtonDbBatch.mockResolvedValue({
      checked: 2,
      updated: 2,
      failed: 0,
      processed: 2,
    })

    const result = await runEnrichmentJobStep({
      steamid: "76561198000000000",
      kind: "protondb",
      payload: { appids, force: false },
      deadlineMs: Date.now() + 50_000,
    })

    expect(result.done).toBe(true)
    expect(mockedResolveAppidsForSource).not.toHaveBeenCalled()
  })
})

describe("runEnrichmentJobStep error reporting", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("returns the wishlist sync error as the step error", async () => {
    vi.mocked(syncSteamWishlist).mockResolvedValue({ count: 0, error: "Wishlist is private" })

    const result = await runEnrichmentJobStep({
      steamid: "76561198000000000",
      kind: "wishlist",
      payload: {},
      deadlineMs: Date.now() + 50_000,
    })

    expect(result.done).toBe(true)
    expect(result.error).toBe("Wishlist is private")
    expect(result.progress.message).toBe("Wishlist is private")
  })

  it("reports an AWACY catalog failure so the worker backs off", async () => {
    vi.mocked(syncAnticheatCatalogs).mockResolvedValue({
      awacyError: "AWACY games.json returned 0 rows",
      levvvelComplete: true,
    } as Awaited<ReturnType<typeof syncAnticheatCatalogs>>)

    const result = await runEnrichmentJobStep({
      steamid: "76561198000000000",
      kind: "anticheat_catalog",
      payload: {},
      deadlineMs: Date.now() + 50_000,
    })

    expect(result.done).toBe(false)
    expect(result.error).toBe("AWACY games.json returned 0 rows")
  })
})

describe("runEnrichmentJobStep anticheat phases", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("keeps the Denuvo priority order across steps", async () => {
    const mockedBatch = vi.mocked(runAnticheatBatch)
    const batchOf = (processed: number) => ({
      checked: processed,
      updated: processed,
      failed: 0,
      processed,
      schemaError: undefined,
      storePageFetchPending: false,
    })
    // 1 is fresh and settled, 2 was never checked, 3 is the requested scope.
    denuvoMeta.rows = [
      { appid: 1, denuvoAntiTamper: false, denuvoConfidence: "high", denuvoCheckedAt: new Date() },
    ]
    const step = (payload: Parameters<typeof runEnrichmentJobStep>[0]["payload"]) =>
      runEnrichmentJobStep({
        steamid: "76561198000000000",
        kind: "anticheat",
        payload,
        deadlineMs: Date.now() + 50_000,
      })

    mockedBatch.mockResolvedValueOnce(batchOf(3))
    const catalog = await step({ appids: [1, 2, 3], scopeAppids: [3] })
    expect(catalog.done).toBe(false)
    expect(catalog.payload.anticheatPhase).toBe("denuvo")
    expect(catalog.payload.cursor).toBe(0)

    mockedBatch.mockResolvedValueOnce(batchOf(1))
    const first = await step(catalog.payload)
    expect(first.payload.appids).toEqual([3, 2, 1])
    expect(first.payload.cursor).toBe(1)

    mockedBatch.mockResolvedValueOnce(batchOf(2))
    const second = await step(first.payload)
    expect(second.done).toBe(true)
    // The second Denuvo step must slice the same order the first one worked through.
    expect(mockedBatch.mock.calls[2]?.[0].map((row) => row.appid)).toEqual([3, 2, 1])
    expect(mockedBatch.mock.calls[2]?.[1]).toBe(1)
  })
})
