/**
 * Builds the e2e database: migrations plus a small demo profile from a hand-written fixture,
 * so dashboard pages render without a Steam API key or any network call.
 */
import { closeDb, getDb } from "@/lib/db/client"
import { runMigrations } from "@/lib/db/migrate"
import {
  anticheatEntries,
  howlongtobeatEntries,
  profileGameAchievements,
  profileGames,
  protondbEntries,
  steamAppDetails,
  steamGames,
  steamProfiles,
  steamspyEntries,
} from "@/lib/db/schema"
import { DEMO_GAMES } from "./fixtures/demo-library"

export const DEMO_STEAMID = "76561190000000001"

const main = async () => {
  await runMigrations()

  const db = getDb()
  const now = new Date()

  await db.insert(steamProfiles).values({
    steamid: DEMO_STEAMID,
    personaName: "Demo-Gamer",
    visibilityState: 3,
    steamLevel: 42,
    lastSyncedAt: now,
    wishlistLastSyncedAt: now,
  })

  await db.insert(steamGames).values(DEMO_GAMES.map((g) => ({ appid: g.appid, name: g.name })))

  await db.insert(profileGames).values(
    DEMO_GAMES.map((g) => ({
      steamid: DEMO_STEAMID,
      appid: g.appid,
      playtimeForeverMinutes: g.playtimeMinutes,
      playtime2weeksMinutes: g.recentMinutes ?? 0,
      lastSyncedAt: now,
    }))
  )

  await db.insert(steamAppDetails).values(
    DEMO_GAMES.map((g) => ({
      appid: g.appid,
      type: "game",
      developers: [g.developer],
      publishers: [g.developer],
      genres: g.genres.map((description, i) => ({ id: String(i + 1), description })),
      platforms: { windows: g.platforms[0], mac: g.platforms[1], linux: g.platforms[2] },
      releaseDate: { coming_soon: false, date: g.released },
      steamDeckCompatibility: g.deck,
      lastCheckedAt: now,
    }))
  )

  // A game without a value still gets a checked row, the way a finished lookup leaves one.
  await db.insert(protondbEntries).values(
    DEMO_GAMES.map((g) => ({
      appid: g.appid,
      tier: g.proton ?? "unknown",
      confidence: g.proton ? "good" : null,
      totalReports: g.proton ? 40 : 0,
      lastCheckedAt: now,
    }))
  )

  await db.insert(howlongtobeatEntries).values(
    DEMO_GAMES.map((g) => ({
      appid: g.appid,
      matchedName: g.hltbMainMinutes ? g.name : null,
      matchConfidence: g.hltbMainMinutes ? 1 : null,
      mainStoryMinutes: g.hltbMainMinutes ?? null,
      mainExtraMinutes: g.hltbMainMinutes ? Math.round(g.hltbMainMinutes * 1.4) : null,
      completionistMinutes: g.hltbMainMinutes ? g.hltbMainMinutes * 2 : null,
      lastCheckedAt: now,
    }))
  )

  await db.insert(anticheatEntries).values(
    DEMO_GAMES.map((g) => ({
      appid: g.appid,
      matchedName: g.antiCheat ? g.name : null,
      anticheatNames: g.antiCheat ? [g.antiCheat.software] : null,
      status: g.antiCheat?.status ?? "Unknown",
      denuvoAntiTamper: false,
      denuvoConfidence: "none",
      denuvoCheckedAt: now,
      lastCheckedAt: now,
    }))
  )

  await db.insert(steamspyEntries).values(
    DEMO_GAMES.map((g) => ({
      appid: g.appid,
      positive: g.reviews?.positive ?? null,
      negative: g.reviews?.negative ?? null,
      owners: g.reviews ? "200,000 .. 500,000" : null,
      tags: g.reviews ? g.genres : null,
      lastCheckedAt: now,
    }))
  )

  await db.insert(profileGameAchievements).values(
    DEMO_GAMES.map((g) => ({
      steamid: DEMO_STEAMID,
      appid: g.appid,
      unlockedCount: g.achievements?.unlocked ?? 0,
      totalCount: g.achievements?.total ?? 0,
      completionPercent: g.achievements
        ? Math.round((g.achievements.unlocked / g.achievements.total) * 100)
        : 0,
      hasAchievements: Boolean(g.achievements),
      lastCheckedAt: now,
    }))
  )

  console.log(`[e2e] demo profile ${DEMO_STEAMID} with ${DEMO_GAMES.length} games`)
  await closeDb()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
