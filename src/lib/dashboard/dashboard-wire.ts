import { AWACY_SITE, LEVVVEL_KERNEL_URL } from "@/lib/anticheat/anticheat-types"
import { computeCompletionPercent } from "@/lib/dashboard/achievement-completion"
import { TAGS_PER_GAME } from "@/lib/dashboard/genre-chart-data"
import { resolveDenuvoDisplayState } from "@/lib/steam/denuvo/resolve-denuvo-display-state"
import { getSteamStoreUrl } from "@/lib/utils/steam-url"
import type {
  DashboardGame,
  DashboardGameWire,
  DashboardPayload,
  DashboardPayloadWire,
  MacCompatRating,
  WireTime,
} from "@/types/dashboard"

// The dashboard layout serializes every game into each page's HTML, so the wire
// form leaves out whatever the client can rebuild. toWireGame and fromWireGame
// must stay inverses: dashboard-wire.test.ts round-trips a full game.

const iconUrlFromHash = (appid: number, hash: string): string =>
  `https://media.steampowered.com/steamcommunity/public/images/apps/${appid}/${hash}.jpg`

const storeAssetBase = (appid: number): string =>
  `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/`

const awacySourceUrl = `${AWACY_SITE}/`
const protondbSourceUrl = (appid: number): string =>
  `https://www.protondb.com/app/${appid}`
const hltbSourceUrl = (hltbId?: string): string | undefined =>
  hltbId ? `https://howlongtobeat.com/game/${hltbId}` : undefined

/** Drops undefined keys: React serializes each one as "$undefined" in the page. */
const compact = <T extends object>(value: T): T => {
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (record[key] === undefined) delete record[key]
  }
  return value
}

/** Omit the usual value; `null` marks a value that is really absent. */
const omitDefault = <T>(value: T | undefined, usual: T | undefined): T | null | undefined =>
  value === usual ? undefined : value === undefined ? null : value

const withDefault = <T>(value: T | null | undefined, usual: T | undefined): T | undefined =>
  value === undefined ? usual : value === null ? undefined : value

const omitUnknown = (rating: MacCompatRating): MacCompatRating | undefined =>
  rating === "unknown" ? undefined : rating

const toWireTime = (iso?: string): WireTime | undefined => {
  if (iso === undefined) return undefined
  const ms = Date.parse(iso)
  return !Number.isNaN(ms) && new Date(ms).toISOString() === iso ? ms : iso
}

const fromWireTime = (value?: WireTime): string | undefined =>
  typeof value === "number" ? new Date(value).toISOString() : value

// A relative path never holds "://"; a URL from any other host is sent whole.
const relativize = (url: string | undefined, base: string): string | undefined =>
  url?.startsWith(base) ? url.slice(base.length) : url

const absolutize = (value: string | undefined, base: string): string | undefined =>
  value === undefined || value.includes("://") ? value : base + value

export const toWireGame = (game: DashboardGame): DashboardGameWire => {
  const { appid } = game
  const {
    achievements,
    hltb,
    antiCheat: ac,
    steamspy,
    protondb,
    steamDetails: details,
    macosCompat: mac,
  } = game
  const assetBase = storeAssetBase(appid)
  const hash = game.iconUrl?.match(/\/([0-9a-f]{40})\.jpg$/)?.[1]
  const iconHash =
    hash && game.iconUrl === iconUrlFromHash(appid, hash) ? hash : undefined

  return compact({
    appid,
    name: game.name,
    iconHash,
    // The mapper falls back to the logo, so an icon equal to it need not travel.
    iconUrl:
      iconHash || game.iconUrl === game.logoUrl
        ? undefined
        : relativize(game.iconUrl, assetBase),
    logoUrl: relativize(game.logoUrl, assetBase),
    playtimeForeverMinutes: game.playtimeForeverMinutes || undefined,
    playtime2WeeksMinutes: game.playtime2WeeksMinutes || undefined,
    lastSyncedAt: toWireTime(game.lastSyncedAt),
    achievements:
      achievements &&
      compact({
        unlockedCount: achievements.unlockedCount || undefined,
        totalCount: achievements.totalCount || undefined,
        hasAchievements: omitDefault(
          achievements.hasAchievements,
          achievements.totalCount > 0
        ),
        lastCheckedAt: toWireTime(achievements.lastCheckedAt),
      }),
    hltb:
      hltb &&
      compact({
        hltbId: hltb.hltbId,
        matchedName: omitDefault(hltb.matchedName, game.name),
        mainStoryMinutes: hltb.mainStoryMinutes,
        mainExtraMinutes: hltb.mainExtraMinutes,
        completionistMinutes: hltb.completionistMinutes,
        allStylesMinutes: hltb.allStylesMinutes,
        matchConfidence: hltb.matchConfidence,
        sourceUrl: omitDefault(hltb.sourceUrl, hltbSourceUrl(hltb.hltbId)),
        lastCheckedAt: toWireTime(hltb.lastCheckedAt),
      }),
    antiCheat:
      ac &&
      compact({
        matchedName: ac.matchedName,
        status: omitDefault(ac.status, "Unknown"),
        anticheatNames: ac.anticheatNames,
        kernelLevel: omitDefault(ac.kernelLevel, false),
        denuvoAntiTamper: ac.denuvoAntiTamper,
        denuvoAntiCheat: ac.denuvoAntiCheat,
        denuvoConfidence: omitDefault(ac.denuvoConfidence, "none"),
        denuvoSource: omitDefault(ac.denuvoSource, "store_page"),
        denuvoCheckedAt: toWireTime(ac.denuvoCheckedAt),
        nativeLinux: ac.nativeLinux,
        sourceUrl: omitDefault(ac.sourceUrl, awacySourceUrl),
        levvvelSourceUrl: omitDefault(ac.levvvelSourceUrl, LEVVVEL_KERNEL_URL),
        awacyDateChanged: toWireTime(ac.awacyDateChanged),
        matchConfidence: omitDefault(ac.matchConfidence, "none"),
        lastCheckedAt: toWireTime(ac.lastCheckedAt),
      }),
    steamspy:
      steamspy &&
      compact({
        positive: steamspy.positive,
        negative: steamspy.negative,
        // List views read the top tags only; the dialog loads the rest.
        tags: steamspy.tags?.length
          ? steamspy.tags.slice(0, TAGS_PER_GAME)
          : undefined,
        lastCheckedAt: toWireTime(steamspy.lastCheckedAt),
      }),
    protondb:
      protondb &&
      compact({
        tier: protondb.tier,
        confidence: protondb.confidence,
        totalReports: protondb.totalReports,
        sourceUrl: omitDefault(protondb.sourceUrl, protondbSourceUrl(appid)),
        lastCheckedAt: toWireTime(protondb.lastCheckedAt),
      }),
    steamDetails:
      details &&
      compact({
        type: omitDefault(details.type, "game"),
        platforms:
          details.platforms &&
          compact({
            windows: omitDefault(details.platforms.windows, true),
            mac: omitDefault(details.platforms.mac, false),
            linux: omitDefault(details.platforms.linux, false),
          }),
        vrCategories: details.vrCategories?.length
          ? details.vrCategories
          : undefined,
        genres: details.genres?.length ? details.genres : undefined,
        vrSupported: details.vrSupported || undefined,
        vrOnly: details.vrOnly || undefined,
        steamDeckCompatibility: details.steamDeckCompatibility,
        releaseDate:
          details.releaseDate &&
          compact({
            comingSoon: details.releaseDate.comingSoon || undefined,
            date: details.releaseDate.date,
          }),
        lastCheckedAt: toWireTime(details.lastCheckedAt),
      }),
    macosCompat:
      mac &&
      compact({
        native: omitUnknown(mac.native),
        rosetta2: omitUnknown(mac.rosetta2),
        crossover: omitUnknown(mac.crossover),
        lastCheckedAt: toWireTime(mac.lastCheckedAt),
      }),
  })
}

export const fromWireGame = (wire: DashboardGameWire): DashboardGame => {
  const { appid } = wire
  const {
    achievements,
    hltb,
    antiCheat: ac,
    steamspy,
    protondb,
    steamDetails: details,
    macosCompat: mac,
  } = wire
  const assetBase = storeAssetBase(appid)
  const logoUrl = absolutize(wire.logoUrl, assetBase)
  const denuvoCheckedAt = fromWireTime(ac?.denuvoCheckedAt)
  const denuvoConfidence = withDefault(ac?.denuvoConfidence, "none")
  const denuvoSource = withDefault(ac?.denuvoSource, "store_page")

  return {
    appid,
    name: wire.name,
    iconUrl: wire.iconHash
      ? iconUrlFromHash(appid, wire.iconHash)
      : (absolutize(wire.iconUrl, assetBase) ?? logoUrl),
    logoUrl,
    storeUrl: getSteamStoreUrl(appid),
    playtimeForeverMinutes: wire.playtimeForeverMinutes ?? 0,
    playtime2WeeksMinutes: wire.playtime2WeeksMinutes ?? 0,
    lastSyncedAt: fromWireTime(wire.lastSyncedAt),
    achievements: achievements && {
      unlockedCount: achievements.unlockedCount ?? 0,
      totalCount: achievements.totalCount ?? 0,
      completionPercent: computeCompletionPercent(
        achievements.unlockedCount ?? 0,
        achievements.totalCount ?? 0
      ),
      hasAchievements:
        achievements.hasAchievements ?? (achievements.totalCount ?? 0) > 0,
      lastCheckedAt: fromWireTime(achievements.lastCheckedAt),
    },
    hltb: hltb && {
      ...hltb,
      matchedName: withDefault(hltb.matchedName, wire.name),
      sourceUrl: withDefault(hltb.sourceUrl, hltbSourceUrl(hltb.hltbId)),
      lastCheckedAt: fromWireTime(hltb.lastCheckedAt),
    },
    antiCheat: ac && {
      ...ac,
      status: withDefault(ac.status, "Unknown"),
      kernelLevel: withDefault(ac.kernelLevel, false),
      denuvoConfidence,
      denuvoSource,
      denuvoCheckedAt,
      denuvoDisplay: resolveDenuvoDisplayState({
        denuvoAntiTamper: ac.denuvoAntiTamper,
        denuvoConfidence,
        denuvoSource,
        denuvoCheckedAt,
      }),
      sourceUrl: withDefault(ac.sourceUrl, awacySourceUrl),
      levvvelSourceUrl: withDefault(ac.levvvelSourceUrl, LEVVVEL_KERNEL_URL),
      awacyDateChanged: fromWireTime(ac.awacyDateChanged),
      matchConfidence: withDefault(ac.matchConfidence, "none"),
      lastCheckedAt: fromWireTime(ac.lastCheckedAt),
    },
    steamspy: steamspy && {
      ...steamspy,
      lastCheckedAt: fromWireTime(steamspy.lastCheckedAt),
    },
    protondb: protondb && {
      ...protondb,
      sourceUrl: withDefault(protondb.sourceUrl, protondbSourceUrl(appid)),
      lastCheckedAt: fromWireTime(protondb.lastCheckedAt),
    },
    steamDetails: details && {
      ...details,
      type: withDefault(details.type, "game"),
      platforms:
        details.platforms &&
        compact({
          windows: withDefault(details.platforms.windows, true),
          mac: withDefault(details.platforms.mac, false),
          linux: withDefault(details.platforms.linux, false),
        }),
      vrSupported: details.vrSupported ?? false,
      vrOnly: details.vrOnly ?? false,
      releaseDate: details.releaseDate && {
        comingSoon: details.releaseDate.comingSoon ?? false,
        date: details.releaseDate.date,
      },
      lastCheckedAt: fromWireTime(details.lastCheckedAt),
    },
    macosCompat: mac && {
      native: mac.native ?? "unknown",
      rosetta2: mac.rosetta2 ?? "unknown",
      crossover: mac.crossover ?? "unknown",
      lastCheckedAt: fromWireTime(mac.lastCheckedAt),
    },
  }
}

export const fromWirePayload = (wire: DashboardPayloadWire): DashboardPayload => ({
  ...wire,
  games: wire.games.map(fromWireGame),
  wishlistGames: wire.wishlistGames.map(fromWireGame),
})
