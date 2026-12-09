import { and, desc, eq } from "drizzle-orm"
import { getDb } from "@/lib/db/client"
import { getAnticheatCatalogStatsSafe } from "@/lib/db/anticheat-catalog-safe"
import { getDenuvoCatalogStatsSafe } from "@/lib/db/denuvo-catalog-safe"
import {
  loadProfileAchievementsByAppid,
  type ProfileGameAchievementRow,
} from "@/lib/db/profile-achievements-safe"
import { loadSteamGameJoinRowsByAppids } from "@/lib/db/load-steam-game-join-rows"
import { loadMacosCompatByAppid } from "@/lib/db/macos-compat"
import {
  mapProfileAchievementToJoinInput,
  type SteamGameJoinRow,
} from "@/lib/db/steam-game-join-types"
import {
  dedupeCatalogErrorMessage,
  parseAnticheatCatalogErrors,
  parseAnticheatLinkErrors,
} from "@/lib/anticheat/refresh-message"
import { sanitizeWishlistSyncError } from "@/lib/steam/sync-wishlist"
import { mapSteamGameToDashboard } from "@/lib/db/map-dashboard-game"
import {
  dataRefreshLog,
  profileGames,
  profileWishlist,
  steamProfiles,
} from "@/lib/db/schema"
import { getLatestRefreshLogBySource } from "@/lib/db/refresh-log"
import { toWireGame } from "@/lib/dashboard/dashboard-wire"
import type {
  DashboardGame,
  DashboardGameDetail,
  DashboardPayload,
  DashboardPayloadWire,
} from "@/types/dashboard"

export const fetchDashboardPayload = async (
  steamid: string
): Promise<DashboardPayload | null> => {
  const db = getDb()

  const profileRows = await db
    .select()
    .from(steamProfiles)
    .where(eq(steamProfiles.steamid, steamid))
    .limit(1)

  const profile = profileRows[0]
  if (!profile) return null

  // Read path only: import and refresh write these (a hidden country stays empty).
  const steamLevel = profile.steamLevel ?? undefined
  const accountCreatedAt = profile.accountCreatedAt?.toISOString() ?? undefined
  const countryCode = profile.countryCode ?? undefined

  const libraryLinks = await db
    .select()
    .from(profileGames)
    .where(eq(profileGames.steamid, steamid))

  const libraryAppids = libraryLinks.map((r) => r.appid)

  let wishlistLinks: { appid: number; lastSyncedAt: Date | null }[] = []
  try {
    wishlistLinks = await db
      .select({
        appid: profileWishlist.appid,
        lastSyncedAt: profileWishlist.lastSyncedAt,
      })
      .from(profileWishlist)
      .where(eq(profileWishlist.steamid, steamid))
  } catch (error) {
    console.warn(`[dashboard] Failed to load wishlist for ${steamid}:`, error)
    wishlistLinks = []
  }

  const wishlistAppids = wishlistLinks.map((link) => link.appid)
  const joinAppids = [...new Set([...libraryAppids, ...wishlistAppids])]
  const gamesByAppid = await loadSteamGameJoinRowsByAppids(joinAppids)

  // Mac compatibility (AppleGamingWiki): post-import fills it; attach by appid.
  const macosCompatByAppid = await loadMacosCompatByAppid(joinAppids)

  const libraryRows = libraryLinks.map((link) => ({
    playtimeForeverMinutes: link.playtimeForeverMinutes ?? 0,
    playtime2WeeksMinutes: link.playtime2weeksMinutes ?? 0,
    lastSyncedAt: link.lastSyncedAt?.toISOString(),
    game: gamesByAppid.get(link.appid) ?? null,
  }))

  const achievementByAppid = await loadProfileAchievementsByAppid(steamid)

  const wishlistRows = wishlistLinks.map((link) => ({
    lastSyncedAt: link.lastSyncedAt?.toISOString(),
    game: gamesByAppid.get(link.appid) ?? null,
  }))

  const playtimeByAppid = new Map<
    number,
    { playtimeForeverMinutes: number; playtime2WeeksMinutes: number; lastSyncedAt?: string }
  >()

  for (const row of libraryRows) {
    if (!row.game) continue
    playtimeByAppid.set(row.game.appid, {
      playtimeForeverMinutes: row.playtimeForeverMinutes,
      playtime2WeeksMinutes: row.playtime2WeeksMinutes,
      lastSyncedAt: row.lastSyncedAt,
    })
  }

  const mapJoinedGame = (
    game: SteamGameJoinRow | null,
    playtime: {
      playtimeForeverMinutes: number
      playtime2WeeksMinutes: number
      lastSyncedAt?: string
    },
    achievements?: ProfileGameAchievementRow | null
  ): DashboardGame | null => {
    if (!game) return null
    return mapSteamGameToDashboard(game, playtime, {
      achievements: achievements
        ? mapProfileAchievementToJoinInput(achievements)
        : undefined,
    })
  }

  const games = libraryRows
    .map((row) =>
      mapJoinedGame(
        row.game,
        {
          playtimeForeverMinutes: row.playtimeForeverMinutes,
          playtime2WeeksMinutes: row.playtime2WeeksMinutes,
          lastSyncedAt: row.lastSyncedAt,
        },
        row.game ? achievementByAppid.get(row.game.appid) ?? null : null
      )
    )
    .filter((game): game is DashboardGame => game !== null)

  const wishlistGames = wishlistRows
    .map((row) => {
      if (!row.game) return null
      const owned = playtimeByAppid.get(row.game.appid)
      return mapJoinedGame(
        row.game,
        {
          playtimeForeverMinutes: owned?.playtimeForeverMinutes ?? 0,
          playtime2WeeksMinutes: owned?.playtime2WeeksMinutes ?? 0,
          lastSyncedAt: owned?.lastSyncedAt ?? row.lastSyncedAt,
        },
        // owned+wishlisted titles share profile_game_achievements rows
        achievementByAppid.get(row.game.appid) ?? null
      )
    })
    .filter((game): game is DashboardGame => game !== null)

  const attachMacCompat = (game: DashboardGame) => {
    const entry = macosCompatByAppid.get(game.appid)
    if (!entry) return
    game.macosCompat = {
      native: entry.native,
      rosetta2: entry.rosetta2,
      crossover: entry.crossover,
      lastCheckedAt: entry.lastCheckedAt,
    }
  }
  games.forEach(attachMacCompat)
  wishlistGames.forEach(attachMacCompat)

  games.sort((a, b) => a.name.localeCompare(b.name))
  wishlistGames.sort((a, b) => a.name.localeCompare(b.name))

  const anticheatCatalog = await getAnticheatCatalogStatsSafe()
  const denuvoCatalog = await getDenuvoCatalogStatsSafe()

  const catalogLogRows = await db
    .select({ message: dataRefreshLog.message })
    .from(dataRefreshLog)
    .where(eq(dataRefreshLog.source, "anticheat_catalog"))
    .orderBy(desc(dataRefreshLog.startedAt))
    .limit(1)

  const linkLogRows = await db
    .select({ message: dataRefreshLog.message })
    .from(dataRefreshLog)
    .where(
      and(
        eq(dataRefreshLog.steamid, steamid),
        eq(dataRefreshLog.source, "anticheat")
      )
    )
    .orderBy(desc(dataRefreshLog.startedAt))
    .limit(1)

  const anticheatCatalogLog = catalogLogRows[0]
  const anticheatLinkLog = linkLogRows[0]

  const catalogErrorMessage = dedupeCatalogErrorMessage(
    anticheatCatalog.setupError,
    anticheatCatalog.levvvel.errorMessage,
    denuvoCatalog.errorMessage,
    parseAnticheatCatalogErrors(anticheatCatalogLog?.message)
  )

  const sourceHealth = await getLatestRefreshLogBySource(steamid)

  return {
    profile: {
      steamid: profile.steamid,
      personaName: profile.personaName ?? "Unknown",
      avatarUrl: profile.avatarUrl ?? "",
      profileUrl: profile.profileUrl ?? "",
      steamLevel,
      accountCreatedAt,
      countryCode,
      lastSyncedAt: profile.lastSyncedAt?.toISOString() ?? undefined,
      wishlistLastSyncedAt: profile.wishlistLastSyncedAt?.toISOString() ?? undefined,
      wishlistSyncError: sanitizeWishlistSyncError(profile.wishlistSyncError),
      anticheatLinkError: parseAnticheatLinkErrors(anticheatLinkLog?.message),
      anticheatCatalog: {
        awacyCount: anticheatCatalog.awacy.rowCount,
        levvvelCount: anticheatCatalog.levvvel.rowCount,
        denuvoAntiTamperCount: denuvoCatalog.count,
        awacyLastSyncedAt: anticheatCatalog.awacy.lastSyncedAt,
        levvvelLastSyncedAt: anticheatCatalog.levvvel.lastSyncedAt,
        denuvoAntiTamperLastSyncedAt: denuvoCatalog.lastSyncedAt,
        levvvelComplete: anticheatCatalog.levvvel.complete,
        denuvoAntiTamperComplete: denuvoCatalog.complete,
        errorMessage: catalogErrorMessage,
      },
    },
    games,
    wishlistGames,
    sourceHealth,
  }
}

/** The slim payload the dashboard layout and its API route hand to the browser. */
export const fetchDashboardWirePayload = async (
  steamid: string
): Promise<DashboardPayloadWire | null> => {
  const payload = await fetchDashboardPayload(steamid)
  return (
    payload && {
      ...payload,
      games: payload.games.map(toWireGame),
      wishlistGames: payload.wishlistGames.map(toWireGame),
    }
  )
}

/** Dialog-only fields for one game; null when the profile neither owns nor wishlists it. */
export const fetchDashboardGameDetail = async (
  steamid: string,
  appid: number
): Promise<DashboardGameDetail | null> => {
  const db = getDb()
  const owned = await db
    .select({ appid: profileGames.appid })
    .from(profileGames)
    .where(and(eq(profileGames.steamid, steamid), eq(profileGames.appid, appid)))
    .limit(1)

  if (!owned.length) {
    let wishlisted: { appid: number }[] = []
    try {
      wishlisted = await db
        .select({ appid: profileWishlist.appid })
        .from(profileWishlist)
        .where(
          and(eq(profileWishlist.steamid, steamid), eq(profileWishlist.appid, appid))
        )
        .limit(1)
    } catch (error) {
      console.warn(`[dashboard] Failed to load wishlist for ${steamid}:`, error)
    }
    if (!wishlisted.length) return null
  }

  const row = (await loadSteamGameJoinRowsByAppids([appid])).get(appid)
  if (!row) return null

  const game = mapSteamGameToDashboard(row, {
    playtimeForeverMinutes: 0,
    playtime2WeeksMinutes: 0,
  })
  return {
    hltb: game.hltb && {
      imageUrl: game.hltb.imageUrl,
      platforms: game.hltb.platforms,
      reviewScore: game.hltb.reviewScore,
    },
    antiCheat: game.antiCheat && {
      denuvoEvidence: game.antiCheat.denuvoEvidence,
      notes: game.antiCheat.notes,
      slug: game.antiCheat.slug,
      levvvelAntiCheatNames: game.antiCheat.levvvelAntiCheatNames,
      levvvelDeveloper: game.antiCheat.levvvelDeveloper,
      levvvelPublisher: game.antiCheat.levvvelPublisher,
      levvvelMatchedName: game.antiCheat.levvvelMatchedName,
    },
    steamspy: game.steamspy && {
      owners: game.steamspy.owners,
      ccu: game.steamspy.ccu,
      tags: game.steamspy.tags,
    },
    protondb: game.protondb && {
      latestReportedAt: game.protondb.latestReportedAt,
    },
    steamDetails: game.steamDetails && {
      categories: game.steamDetails.categories,
    },
  }
}
