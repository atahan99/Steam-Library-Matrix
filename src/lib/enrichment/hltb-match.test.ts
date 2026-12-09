import { describe, expect, it } from "vitest"
import type { HltbSearchHit } from "@/lib/enrichment/hltb-client"
import {
  buildSearchQuery,
  evaluateHltbDetailAcceptance,
  getBaseTitle,
  isAcceptableHltbName,
  isEditionVariant,
  pickBestHltbHit,
  resolveHltbSearchQueries,
  stripSubtitle,
} from "@/lib/enrichment/hltb-match"
import { normalizeGameTitle } from "@/lib/utils/normalize-game-name"

const hit = (partial: Partial<HltbSearchHit> & Pick<HltbSearchHit, "gameId" | "gameName">): HltbSearchHit => ({
  profileSteam: null,
  compMainSeconds: null,
  compPlusSeconds: null,
  comp100Seconds: null,
  compAllSeconds: null,
  compAllCount: 10,
  ...partial,
})

describe("hltb-match", () => {
  it("builds multiple search queries for edition and subtitle names", () => {
    expect(resolveHltbSearchQueries("Bad North: Jotunn Edition")).toEqual(
      expect.arrayContaining(["bad north jotunn edition", "bad north"])
    )
    expect(stripSubtitle("Game Name: The Subtitle")).toBe("Game Name")
    expect(getBaseTitle("Sid Meier's Civilization IV: Colonization")).toBe(
      "sid meiers civilization iv colonization"
    )
  })

  it("prefers the steam-linked hit when present", () => {
    const result = pickBestHltbHit(
      [
        hit({ gameId: "1", gameName: "Portal", profileSteam: 400 }),
        hit({ gameId: "2", gameName: "Portal 2" }),
      ],
      400,
      "Portal"
    )

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.hit.gameId).toBe("1")
      expect(result.matchedBySteamId).toBe(true)
    }
  })

  it("rejects weak token overlap matches", () => {
    const result = pickBestHltbHit(
      [hit({ gameId: "9", gameName: "Completely Different Game" })],
      730,
      "Counter-Strike 2"
    )

    expect(result.ok).toBe(false)
  })

  it("accepts aligned base titles during detail validation", () => {
    const match = pickBestHltbHit(
      [hit({ gameId: "10", gameName: "BioShock" })],
      7670,
      "BioShock"
    )
    expect(match.ok).toBe(true)
    if (!match.ok) return

    const acceptance = evaluateHltbDetailAcceptance(7670, "BioShock", match, {
      gameName: "BioShock",
      profileSteam: null,
    })

    expect(acceptance.ok).toBe(true)
  })

  it("accepts an HLTB title that adds a subtitle to the full Steam name", () => {
    expect(isAcceptableHltbName("WRC 7", "WRC 7: World Rally Championship")).toBe(true)
  })

  it("does not boost a subtitle match for a single bare word", () => {
    const result = pickBestHltbHit(
      [hit({ gameId: "21", gameName: "Doom: The Dark Ages" })],
      379720,
      "Doom"
    )
    expect(result.ok ? result.confidence : 0).toBeLessThan(0.72)
  })

  it("still prefers an exact name over a subtitle match", () => {
    const result = pickBestHltbHit(
      [
        hit({ gameId: "22", gameName: "WRC 7: World Rally Championship" }),
        hit({ gameId: "23", gameName: "WRC 7" }),
      ],
      621830,
      "WRC 7"
    )
    expect(result.ok && result.hit.gameId).toBe("23")
  })
})

describe("normalizeGameTitle", () => {
  it("separates words instead of gluing them", () => {
    expect(normalizeGameTitle("Half-Life: Alyx")).toBe("half life alyx")
    expect(normalizeGameTitle("DARK SOULS™ III")).toBe("dark souls iii")
    expect(normalizeGameTitle("Sid Meier's S.T.A.L.K.E.R.")).toBe("sid meiers stalker")
  })

  it("folds accents", () => {
    expect(normalizeGameTitle("Pokémon Café")).toBe("pokemon cafe")
    expect(normalizeGameTitle("Pokemon Cafe")).toBe("pokemon cafe")
  })

  it("keeps the raw trimmed name for non-Latin titles", () => {
    expect(normalizeGameTitle("  東方紅魔郷 ")).toBe("東方紅魔郷")
    expect(normalizeGameTitle("ペルソナ5")).toBe("ペルソナ5")
    expect(buildSearchQuery(" 東方紅魔郷 ")).toBe("東方紅魔郷")
    expect(normalizeGameTitle(" - ")).toBe("")
  })
})

describe("HLTB name acceptance without a Steam link", () => {
  it.each([
    ["Grand Theft Auto V Legacy", "Grand Theft Auto"],
    ["Sid Meier's Civilization V", "Sid Meier's Civilization"],
    ["Portal 2", "Portal"],
    ["Left 4 Dead", "Left 4 Dead 2"],
    ["Dishonored 2", "Dishonored"],
    ["Hogwarts Legacy", "Hogwarts"],
    ["Rise of the Tomb Raider", "Shadow of the Tomb Raider"],
    ["Half-Life 2: Episode Two", "Half-Life 2: Episode One"],
    ["Batman: Arkham City", "Batman"],
    ["Game of Thrones", "Thrones"],
    ["EA Play", "EA Playground"],
    ["Final Fantasy V", "Final Fantasy X"],
    ["東方紅魔郷", "東方妖々夢"],
  ])("rejects %s vs %s, in both directions", (steamName, hltbName) => {
    expect(isAcceptableHltbName(steamName, hltbName)).toBe(false)
    expect(isAcceptableHltbName(hltbName, steamName)).toBe(false)
  })

  it.each([
    ["Portal 2", "Portal 2"],
    ["DARK SOULS™ III", "Dark Souls III"],
    ["Age of Empires IV: Anniversary Edition", "Age of Empires IV"],
    ["Batman: Arkham Asylum GOTY Edition", "Batman: Arkham Asylum"],
    ["Dishonored Definitive Edition", "Dishonored"],
    ["Dark Souls: Remastered", "Dark Souls"],
    ["Fallout 3 - Game of the Year Edition", "Fallout 3"],
    ["Dragon Age: Origins Complete Edition", "Dragon Age: Origins"],
    ["Tomb Raider: The Last Revelation (1999)", "Tomb Raider: The Last Revelation"],
    ["Batman - The Telltale Series", "Batman: The Telltale Series"],
    ["Pokémon Café", "Pokemon Cafe"],
    ["Spider-Man", "Spiderman"],
    ["Civilization 5", "Civilization V"],
    ["Grand Theft Auto V Legacy", "Grand Theft Auto V"],
    ["東方紅魔郷", "東方紅魔郷"],
  ])("accepts %s vs %s", (steamName, hltbName) => {
    expect(isAcceptableHltbName(steamName, hltbName)).toBe(true)
  })

  it("no longer treats numerals and title words as edition words", () => {
    expect(isEditionVariant("Final Fantasy V", "Final Fantasy X")).toBe(false)
    expect(isEditionVariant("Hogwarts Legacy", "Hogwarts")).toBe(false)
    expect(isEditionVariant("Fallout 3 Game of the Year Edition", "Fallout 3")).toBe(true)
  })

  it("searches without a release qualifier that follows a number", () => {
    expect(resolveHltbSearchQueries("Grand Theft Auto V Legacy")).toContain(
      "grand theft auto v"
    )
    expect(getBaseTitle("Hogwarts Legacy")).toBe("hogwarts legacy")
    expect(getBaseTitle("Legacy of Kain 2 Remastered")).toBe("legacy kain 2")
  })

  it("never scores above 1", () => {
    const result = pickBestHltbHit(
      [hit({ gameId: "30", gameName: "Dark Souls" })],
      1,
      "Dark Souls: Remastered"
    )
    expect(result.ok && result.confidence).toBeLessThanOrEqual(1)
  })
})

describe("evaluateHltbDetailAcceptance", () => {
  const match = {
    ok: true as const,
    hit: hit({ gameId: "40", gameName: "Dark Souls" }),
    confidence: 0.9,
    matchedBySteamId: false,
  }

  it("rejects a different title whose HLTB entry links another Steam app", () => {
    expect(
      evaluateHltbDetailAcceptance(570940, "Dark Souls: Remastered", match, {
        gameName: "Dark Souls II",
        profileSteam: 236430,
      })
    ).toEqual({ ok: false, reason: "steam id mismatch (HLTB links 236430)" })
  })

  it("accepts the same title when HLTB links another edition's Steam app", () => {
    for (const [appid, steamName, gameName, linked] of [
      [7670, "BioShock", "BioShock", 409710],
      [8930, "Sid Meier's Civilization V", "Sid Meier's Civilization V", 50100],
      [8980, "Borderlands GOTY", "Borderlands", 729040],
      [570940, "Dark Souls: Remastered", "Dark Souls", 211420],
    ] as const) {
      expect(
        evaluateHltbDetailAcceptance(appid, steamName, match, { gameName, profileSteam: linked }),
        steamName
      ).toMatchObject({ ok: true, via: "edition_variant" })
    }
  })

  it("still accepts an edition variant when HLTB links no Steam app", () => {
    const result = evaluateHltbDetailAcceptance(570940, "Dark Souls: Remastered", match, {
      gameName: "Dark Souls",
      profileSteam: null,
    })
    expect(result).toMatchObject({ ok: true, via: "edition_variant" })
    expect(result.ok && result.confidence).toBeGreaterThanOrEqual(0.85)
  })
})
