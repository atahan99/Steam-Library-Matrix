import { beforeEach, describe, expect, it, vi } from "vitest"

const { searchMock, insertMock, updateMock, existingRow } = vi.hoisted(() => ({
  searchMock: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
  existingRow: { current: undefined as Record<string, unknown> | undefined },
}))

vi.mock("@/lib/enrichment/hltb-client", () => ({
  searchHltbGames: searchMock,
  fetchHltbDetail: vi.fn(),
  hoursToMinutes: vi.fn(),
  computeAllStylesMinutes: vi.fn(),
}))
vi.mock("@/lib/db/client", () => ({
  getDb: () => ({
    insert: insertMock,
    update: updateMock,
    select: () => ({
      from: () => ({
        where: async () => (existingRow.current ? [existingRow.current] : []),
      }),
    }),
  }),
}))
vi.mock("@/lib/db/schema", () => ({ howlongtobeatEntries: { appid: "appid" } }))

import { enrichSingleHowLongToBeatGame } from "@/lib/enrichment/howlongtobeat"

const hit = (gameName: string) => ({
  gameId: "1",
  gameName,
  profileSteam: null,
  compMainSeconds: null,
  compPlusSeconds: null,
  comp100Seconds: null,
  compAllSeconds: null,
  compAllCount: 1,
})

describe("enrichSingleHowLongToBeatGame", () => {
  let insertedValues: Record<string, unknown> | undefined
  let conflictSet: Record<string, unknown> | undefined
  let updateSet: Record<string, unknown> | undefined

  beforeEach(() => {
    searchMock.mockReset()
    insertMock.mockReset()
    updateMock.mockReset()
    existingRow.current = undefined
    insertedValues = conflictSet = updateSet = undefined
    insertMock.mockReturnValue({
      values: (values: Record<string, unknown>) => {
        insertedValues = values
        return {
          onConflictDoUpdate: async (config: { set: Record<string, unknown> }) => {
            conflictSet = config.set
          },
        }
      },
    })
    updateMock.mockReturnValue({
      set: (set: Record<string, unknown>) => {
        updateSet = set
        return { where: async () => undefined }
      },
    })
  })

  it.each([
    ["5xx", new Error("HLTB HTTP 503")],
    ["network", new TypeError("fetch failed")],
    ["changed response", new Error("HLTB search response has no data array")],
  ])("does not negative-cache a %s error", async (_label, error) => {
    searchMock.mockRejectedValue(error)
    const result = await enrichSingleHowLongToBeatGame(1, "Portal", { applyDelay: false })
    expect(result).toEqual({ checked: 1, updated: 0, failed: 1, skippedLowConfidence: 0 })
    expect(insertMock).not.toHaveBeenCalled()
  })

  it("flags a 429 so the batch can stop, without negative-caching", async () => {
    searchMock.mockRejectedValue(new Error("HLTB HTTP 429"))
    const result = await enrichSingleHowLongToBeatGame(1, "Portal", { applyDelay: false })
    expect(result.rateLimited).toBe(true)
    expect(insertMock).not.toHaveBeenCalled()
  })

  it("negative-caches a clean search with no results", async () => {
    searchMock.mockResolvedValue([])
    await enrichSingleHowLongToBeatGame(1, "Portal", { applyDelay: false })
    expect(insertMock).toHaveBeenCalledTimes(1)
    expect(insertedValues?.matchedName).toBe("[failed: no results]")
  })

  it("records low confidence when a later fallback query returns nothing", async () => {
    searchMock
      .mockResolvedValueOnce([hit("Something Else Entirely")])
      .mockResolvedValue([])
    const result = await enrichSingleHowLongToBeatGame(1, "Batman: Arkham City", {
      applyDelay: false,
    })
    expect(searchMock.mock.calls.length).toBeGreaterThan(1)
    expect(result.skippedLowConfidence).toBe(1)
    expect(insertedValues?.matchedName).toMatch(/^\[skipped: low confidence/)
  })

  it("keeps the match of a row that has times when a re-check finds nothing", async () => {
    existingRow.current = {
      matchedName: "Portal",
      matchConfidence: 1,
      mainStoryMinutes: 180,
      mainExtraMinutes: null,
      completionistMinutes: null,
    }
    searchMock.mockResolvedValue([])
    await enrichSingleHowLongToBeatGame(1, "Portal", { applyDelay: false })
    expect(insertMock).not.toHaveBeenCalled()
    expect(Object.keys(updateSet ?? {}).sort()).toEqual(["lastCheckedAt", "updatedAt"])
  })

  it("clears a stored match the name rules no longer accept", async () => {
    existingRow.current = {
      matchedName: "Grand Theft Auto",
      matchConfidence: 0.85,
      mainStoryMinutes: 600,
      mainExtraMinutes: null,
      completionistMinutes: null,
    }
    searchMock.mockResolvedValue([])
    await enrichSingleHowLongToBeatGame(1, "Grand Theft Auto V Legacy", { applyDelay: false })
    expect(updateMock).not.toHaveBeenCalled()
    expect(conflictSet).toMatchObject({
      hltbId: null,
      matchedName: "[failed: no results]",
      mainStoryMinutes: null,
      allStylesMinutes: null,
    })
  })
})
