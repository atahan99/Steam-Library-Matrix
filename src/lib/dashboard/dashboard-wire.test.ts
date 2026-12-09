import { describe, expect, it } from "vitest"
import { fromWireGame, toWireGame } from "@/lib/dashboard/dashboard-wire"
import { mapSteamGameToDashboard } from "@/lib/db/map-dashboard-game"
import type { DashboardGame, DashboardGameFull } from "@/types/dashboard"

const HASH = "feccaf73a3bde702d1978afff6ba6540bf5331fe"
const ASSETS = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/123/"

const fullGame = (): DashboardGameFull => ({
  ...mapSteamGameToDashboard(
    {
      appid: 123,
      name: "Test Game",
      iconUrl: `https://media.steampowered.com/steamcommunity/public/images/apps/123/${HASH}.jpg`,
      logoUrl: `${ASSETS}abc/header.jpg?t=1796125511`,
      storeUrl: "https://store.steampowered.com/app/123/",
      steamAppDetails: {
        type: "dlc",
        platforms: { windows: true, mac: false, linux: true },
        categories: [
          { id: 2, description: "Single-player" },
          { id: 31, description: "VR Supported" },
        ],
        steamDeckCompatibility: "verified",
        genres: [{ id: "1", description: "Action" }],
        releaseDate: { coming_soon: false, date: "May 26, 2026" },
        lastCheckedAt: "2026-01-01T00:00:00.000Z",
      },
      howlongtobeatEntry: {
        hltbId: "85276",
        matchedName: "Test Game: Remastered",
        matchConfidence: 0.95,
        mainStoryMinutes: 600,
        mainExtraMinutes: 900,
        completionistMinutes: 1200,
        allStylesMinutes: 800,
        imageUrl: "https://howlongtobeat.com/games/85276.jpg",
        platforms: ["PC"],
        reviewScore: 88,
        sourceUrl: "https://howlongtobeat.com/game/85276",
        lastCheckedAt: "2026-01-02T00:00:00.000Z",
      },
      anticheatEntry: {
        matchedName: "Test Game",
        anticheatNames: ["Easy Anti-Cheat"],
        status: "Denied",
        kernelLevel: true,
        notes: "note",
        awacySlug: "test-game",
        denuvoAntiTamper: true,
        denuvoConfidence: "medium",
        denuvoSource: "curator",
        denuvoEvidence: "Listed on a curator",
        denuvoCheckedAt: "2026-01-03T00:00:00.123Z",
        sourceUrl: "https://areweanticheatyet.com/game/test-game",
        levvvelSourceUrl:
          "https://levvvel.com/tech/games-with-kernel-level-anti-cheat-software/",
        matchConfidence: "appid",
        lastCheckedAt: "2026-01-03T00:00:00.000Z",
      },
      protondbEntry: {
        tier: "gold",
        confidence: "strong",
        totalReports: 42,
        sourceUrl: "https://www.protondb.com/app/123",
        lastCheckedAt: "2026-01-05T00:00:00.000Z",
      },
      steamspyEntry: {
        positive: 90,
        negative: 10,
        owners: "0 .. 20,000",
        ccu: 12,
        tags: ["Action", "RPG", "Indie", "Co-op"],
        lastCheckedAt: "2026-01-06T00:00:00.000Z",
      },
    },
    {
      playtimeForeverMinutes: 120,
      playtime2WeeksMinutes: 0,
      lastSyncedAt: "2026-01-06T00:00:00.000Z",
    },
    {
      achievements: {
        unlockedCount: 10,
        totalCount: 20,
        hasAchievements: true,
        lastCheckedAt: "2026-01-07T00:00:00.000Z",
      },
    }
  ),
  macosCompat: {
    native: "perfect",
    rosetta2: "unknown",
    crossover: "runs",
    lastCheckedAt: "2026-01-08T00:00:00.000Z",
  },
})

const overTheWire = (game: DashboardGame): DashboardGame =>
  fromWireGame(JSON.parse(JSON.stringify(toWireGame(game))))

/** The list shape: a full game without the fields the dialog route serves. */
const listShape = (game: DashboardGameFull): DashboardGame => {
  const copy = structuredClone(game)
  delete copy.hltb?.imageUrl
  delete copy.hltb?.platforms
  delete copy.hltb?.reviewScore
  delete copy.antiCheat?.denuvoEvidence
  delete copy.antiCheat?.notes
  delete copy.antiCheat?.slug
  delete copy.steamspy?.owners
  delete copy.steamspy?.ccu
  delete copy.steamDetails?.categories
  if (copy.steamspy?.tags) copy.steamspy.tags = copy.steamspy.tags.slice(0, 3)
  return copy
}

describe("dashboard wire format", () => {
  it("round-trips an enriched game without the dialog-only fields", () => {
    const game = fullGame()
    const back = overTheWire(game)
    expect(back).toEqual(listShape(game))
    expect(back.antiCheat?.denuvoDisplay?.kind).toBe("possible")
    expect(back.achievements?.completionPercent).toBe(50)
    expect(back.steamDetails?.vrCategories).toEqual(["VR Supported"])
  })

  it("sends derivable and default values as nothing at all", () => {
    const wire = toWireGame(fullGame())
    expect(wire.iconHash).toBe(HASH)
    expect(wire.logoUrl).toBe("abc/header.jpg?t=1796125511")
    expect(wire).not.toHaveProperty("storeUrl")
    expect(wire).not.toHaveProperty("iconUrl")
    expect(wire).not.toHaveProperty("playtime2WeeksMinutes")
    expect(wire.antiCheat).not.toHaveProperty("denuvoDisplay")
    expect(wire.antiCheat).not.toHaveProperty("levvvelSourceUrl")
    expect(wire.protondb).not.toHaveProperty("sourceUrl")
    expect(wire.hltb).not.toHaveProperty("sourceUrl")
    expect(wire.hltb).not.toHaveProperty("imageUrl")
    expect(wire.steamspy).toEqual({
      positive: 90,
      negative: 10,
      tags: ["Action", "RPG", "Indie"],
      lastCheckedAt: Date.parse("2026-01-06T00:00:00.000Z"),
    })
    expect(JSON.stringify(wire)).not.toContain("undefined")
  })

  it("keeps an absent value absent instead of turning it into the default", () => {
    const game: DashboardGame = {
      appid: 7,
      name: "Sparse",
      iconUrl: "https://cdn.example/other/icon.png",
      playtimeForeverMinutes: 0,
      playtime2WeeksMinutes: 0,
      lastSyncedAt: "not a date",
      hltb: { hltbId: "9", matchedName: "Sparse" },
      antiCheat: {},
      protondb: {},
      steamspy: {},
      steamDetails: { platforms: { mac: true }, vrSupported: false, vrOnly: false },
    }
    const back = overTheWire(game)
    expect(back.iconUrl).toBe("https://cdn.example/other/icon.png")
    expect(back.lastSyncedAt).toBe("not a date")
    expect(back.hltb?.matchedName).toBe("Sparse")
    expect(back.hltb?.sourceUrl).toBeUndefined()
    expect(back.antiCheat?.status).toBeUndefined()
    expect(back.antiCheat?.kernelLevel).toBeUndefined()
    expect(back.antiCheat?.sourceUrl).toBeUndefined()
    expect(back.antiCheat?.denuvoDisplay?.kind).toBe("unknown")
    expect(back.protondb?.sourceUrl).toBeUndefined()
    expect(back.steamDetails?.type).toBeUndefined()
    expect(back.steamDetails?.platforms).toEqual({ mac: true })
    expect(back.achievements).toBeUndefined()
  })

  it("falls back to the logo when the icon equals it", () => {
    const logoUrl = `${ASSETS}header.jpg?t=1`
    const back = overTheWire({
      appid: 123,
      name: "Wishlisted",
      iconUrl: logoUrl,
      logoUrl,
      playtimeForeverMinutes: 0,
      playtime2WeeksMinutes: 0,
    })
    expect(back.iconUrl).toBe(logoUrl)
    expect(back.logoUrl).toBe(logoUrl)
  })
})
