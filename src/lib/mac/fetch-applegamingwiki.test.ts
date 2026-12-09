import { beforeEach, describe, expect, it, vi } from "vitest"

const fetchWithTimeout = vi.fn()
vi.mock("@/lib/utils/fetch-with-timeout", () => ({ fetchWithTimeout }))

const { fetchAppleGamingWikiCatalog } = await import("./fetch-applegamingwiki")

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

describe("fetchAppleGamingWikiCatalog", () => {
  beforeEach(() => fetchWithTimeout.mockReset())

  it("reads rows from the export page and pages until a short page", async () => {
    const full = Array.from({ length: 500 }, (_, i) => ({
      page: `Game ${i}`,
      native: "na",
      "rosetta 2": "perfect",
      crossover: "runs",
      parallels: "unknown",
    }))
    fetchWithTimeout
      .mockResolvedValueOnce(json(full))
      .mockResolvedValueOnce(json([{ page: 2048, native: "Perfect" }]))

    const rows = await fetchAppleGamingWikiCatalog()

    expect(rows).toHaveLength(501)
    expect(rows[0]).toEqual({
      pageName: "Game 0",
      native: "na",
      rosetta2: "perfect",
      crossover: "runs",
      parallels: "unknown",
    })
    expect(rows[500].pageName).toBe("2048")
    const [firstUrl, secondUrl] = fetchWithTimeout.mock.calls.map((c) => c[0])
    expect(firstUrl).toContain("Special:CargoExport")
    expect(secondUrl).toContain("offset=500")
  })

  it("throws when the wiki answers with something other than a JSON array", async () => {
    fetchWithTimeout.mockResolvedValueOnce(
      new Response("<html>error</html>", { status: 200 })
    )
    await expect(fetchAppleGamingWikiCatalog()).rejects.toThrow(/JSON array/)
  })
})
