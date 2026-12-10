import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db/client", () => ({ isDbConfiguredAtRuntime: async () => true }))
vi.mock("@/lib/db/games", () => ({ upsertGames: vi.fn() }))
vi.mock("@/lib/db/profiles", () => ({ upsertProfile: vi.fn() }))
vi.mock("@/lib/db/profile-games", () => ({
  upsertProfileGames: vi.fn(),
  deleteProfileGamesNotSyncedSince: vi.fn(),
}))
vi.mock("@/lib/steam/steam-api", () => ({
  getOwnedGames: vi.fn(),
  getPlayerSummary: vi.fn().mockResolvedValue({}),
  resolveVanityURL: vi.fn(),
  PRIVATE_LIBRARY_MESSAGE: "private",
  PARTIAL_LIBRARY_MESSAGE: "partial",
}))

import {
  deleteProfileGamesNotSyncedSince,
  upsertProfileGames,
} from "@/lib/db/profile-games"
import { importSteamLibrary } from "@/lib/steam/import-library"
import { getOwnedGames } from "@/lib/steam/steam-api"

const STEAMID = "76561190000000001"
const syncedAt = new Date()

describe("importSteamLibrary removed games", () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it("prunes games the profile no longer owns after a non-empty fetch", async () => {
    vi.mocked(getOwnedGames).mockResolvedValue([
      { appid: 10, name: "Kept", playtimeForever: 0, playtime2Weeks: 0 },
    ])
    vi.mocked(upsertProfileGames).mockResolvedValue(syncedAt)

    await importSteamLibrary(STEAMID)

    expect(deleteProfileGamesNotSyncedSince).toHaveBeenCalledWith(STEAMID, syncedAt)
  })

  it("never prunes when Steam returns no games", async () => {
    vi.mocked(getOwnedGames).mockResolvedValue([])
    vi.mocked(upsertProfileGames).mockResolvedValue(syncedAt)

    await importSteamLibrary(STEAMID)

    expect(deleteProfileGamesNotSyncedSince).not.toHaveBeenCalled()
  })

  it("never prunes when the fetch fails", async () => {
    vi.mocked(getOwnedGames).mockRejectedValue(new Error("Steam API 500"))

    await expect(importSteamLibrary(STEAMID)).rejects.toThrow("private")

    expect(upsertProfileGames).not.toHaveBeenCalled()
    expect(deleteProfileGamesNotSyncedSince).not.toHaveBeenCalled()
  })

  it("reports a partial answer from Steam as such and changes nothing", async () => {
    vi.mocked(getOwnedGames).mockRejectedValue(new Error("partial"))

    await expect(importSteamLibrary(STEAMID)).rejects.toThrow("partial")

    expect(upsertProfileGames).not.toHaveBeenCalled()
    expect(deleteProfileGamesNotSyncedSince).not.toHaveBeenCalled()
  })
})
