/**
 * HowLongToBeat is an unofficial enrichment source.
 * The lookup API may break without notice — failures must not block the dashboard.
 */
import { eq } from "drizzle-orm"
import { getDb } from "@/lib/db/client"
import { howlongtobeatEntries } from "@/lib/db/schema"
import {
  computeAllStylesMinutes,
  fetchHltbDetail,
  hoursToMinutes,
  searchHltbGames,
} from "@/lib/enrichment/hltb-client"
import {
  buildSearchQuery,
  evaluateHltbDetailAcceptance,
  isAcceptableHltbName,
  pickBestHltbHit,
  resolveHltbSearchQueries,
  type HltbMatchResult,
} from "@/lib/enrichment/hltb-match"
import { delay } from "@/lib/utils/delay"
const DELAY_MS = 400

type HltbUpsertRow = {
  appid: number
  hltbId: string
  matchedName: string
  matchConfidence: number
  mainStoryMinutes: number | null
  mainExtraMinutes: number | null
  completionistMinutes: number | null
  allStylesMinutes: number | null
  imageUrl: string | null
  platforms: string[] | null
  reviewScore: number | null
  sourceUrl: string
  lastCheckedAt: Date
  updatedAt: Date
}

const upsertHltbSuccessRow = async (row: HltbUpsertRow) => {
  const db = getDb()
  await db
    .insert(howlongtobeatEntries)
    .values({
      appid: row.appid,
      hltbId: row.hltbId,
      matchedName: row.matchedName,
      matchConfidence: row.matchConfidence,
      mainStoryMinutes: row.mainStoryMinutes,
      mainExtraMinutes: row.mainExtraMinutes,
      completionistMinutes: row.completionistMinutes,
      allStylesMinutes: row.allStylesMinutes,
      imageUrl: row.imageUrl,
      platforms: row.platforms,
      reviewScore: row.reviewScore,
      sourceUrl: row.sourceUrl,
      lastCheckedAt: row.lastCheckedAt,
      updatedAt: row.updatedAt,
    })
    .onConflictDoUpdate({
      target: howlongtobeatEntries.appid,
      set: {
        hltbId: row.hltbId,
        matchedName: row.matchedName,
        matchConfidence: row.matchConfidence,
        mainStoryMinutes: row.mainStoryMinutes,
        mainExtraMinutes: row.mainExtraMinutes,
        completionistMinutes: row.completionistMinutes,
        allStylesMinutes: row.allStylesMinutes,
        imageUrl: row.imageUrl,
        platforms: row.platforms,
        reviewScore: row.reviewScore,
        sourceUrl: row.sourceUrl,
        lastCheckedAt: row.lastCheckedAt,
        updatedAt: row.updatedAt,
      },
    })
}

const upsertHltbNegativeCache = async (
  appid: number,
  gameName: string,
  reason: string
) => {
  const db = getDb()
  const now = new Date()

  const [existing] = await db
    .select({
      matchedName: howlongtobeatEntries.matchedName,
      matchConfidence: howlongtobeatEntries.matchConfidence,
      mainStoryMinutes: howlongtobeatEntries.mainStoryMinutes,
      mainExtraMinutes: howlongtobeatEntries.mainExtraMinutes,
      completionistMinutes: howlongtobeatEntries.completionistMinutes,
    })
    .from(howlongtobeatEntries)
    .where(eq(howlongtobeatEntries.appid, appid))

  const hasTimes = Boolean(
    existing?.mainStoryMinutes ||
      existing?.mainExtraMinutes ||
      existing?.completionistMinutes
  )
  // A miss must not wipe a good match. Confidence 1 means HLTB linked this Steam app;
  // any other stored match stays only while the name rules still accept it.
  if (
    hasTimes &&
    existing?.matchedName &&
    ((existing.matchConfidence ?? 0) >= 1 ||
      isAcceptableHltbName(gameName, existing.matchedName))
  ) {
    await db
      .update(howlongtobeatEntries)
      .set({ lastCheckedAt: now, updatedAt: now })
      .where(eq(howlongtobeatEntries.appid, appid))
    return
  }

  const negative = {
    hltbId: null,
    matchedName: `[${reason}]`,
    matchConfidence: null,
    mainStoryMinutes: null,
    mainExtraMinutes: null,
    completionistMinutes: null,
    allStylesMinutes: null,
    lastCheckedAt: now,
    updatedAt: now,
  }

  await db
    .insert(howlongtobeatEntries)
    .values({ appid, ...negative })
    .onConflictDoUpdate({ target: howlongtobeatEntries.appid, set: negative })
}

// Network errors, 401/403, 429 and 5xx are transient; other HTTP 4xx are treated as definitive.
const isTransientHltbError = (err: unknown) => {
  const status = err instanceof Error ? /^HLTB HTTP (\d+)$/.exec(err.message)?.[1] : undefined
  return !status || ["401", "403", "429"].includes(status) || status.startsWith("5")
}

const thrownHltbFailure = (err: unknown, fallback: string) => ({
  status: isTransientHltbError(err) ? ("retryable" as const) : ("failed" as const),
  reason: err instanceof Error ? err.message : fallback,
})

const enrichOneGame = async (
  appid: number,
  gameName: string
): Promise<
  | { status: "updated"; row: HltbUpsertRow }
  | { status: "failed" | "skipped" | "retryable"; reason: string }
> => {
  const query = buildSearchQuery(gameName)
  if (!query) {
    return { status: "failed", reason: "empty name" }
  }

  let match: HltbMatchResult | undefined
  try {
    for (const query of resolveHltbSearchQueries(gameName)) {
      const result = pickBestHltbHit(await searchHltbGames(query), appid, gameName)
      // Keep the best miss, so "low confidence" is not recorded as "no results".
      if (
        result.ok ||
        !match ||
        match.ok ||
        (result.bestConfidence ?? -1) > (match.bestConfidence ?? -1)
      ) {
        match = result
      }
      if (match.ok) break
    }
  } catch (err) {
    return thrownHltbFailure(err, "search failed")
  }

  if (!match?.ok) {
    if (match?.reason === "low_confidence") {
      return {
        status: "skipped",
        reason: `low confidence (${((match.bestConfidence ?? 0) * 100).toFixed(0)}%)`,
      }
    }
    return { status: "failed", reason: "no results" }
  }

  let detail
  try {
    detail = await fetchHltbDetail(match.hit.gameId)
  } catch (err) {
    return thrownHltbFailure(err, "detail failed")
  }

  const mainStoryMinutes = hoursToMinutes(detail.mainStoryHours)
  const mainExtraMinutes = hoursToMinutes(detail.mainExtraHours)
  const completionistMinutes = hoursToMinutes(detail.completionistHours)
  const allStylesMinutes = computeAllStylesMinutes(
    mainStoryMinutes,
    mainExtraMinutes,
    completionistMinutes,
    hoursToMinutes(detail.allStylesHours)
  )

  if (!mainStoryMinutes && !mainExtraMinutes && !completionistMinutes) {
    return { status: "failed", reason: "no durations on detail page" }
  }

  const acceptance = evaluateHltbDetailAcceptance(appid, gameName, match, detail)
  if (!acceptance.ok) {
    return { status: "failed", reason: acceptance.reason }
  }

  if (acceptance.via === "edition_variant") {
    console.info(
      `[hltb] accepted name fallback appid=${appid} hltb=${match.hit.gameId} (HLTB steam ${detail.profileSteam ?? "none"})`
    )
  }

  const matchConfidence = acceptance.confidence

  const now = new Date()

  return {
    status: "updated",
    row: {
      appid,
      hltbId: match.hit.gameId,
      matchedName: detail.gameName,
      matchConfidence,
      mainStoryMinutes,
      mainExtraMinutes,
      completionistMinutes,
      allStylesMinutes,
      imageUrl: detail.imageUrl ?? match.hit.imageUrl ?? null,
      platforms: detail.platforms.length ? detail.platforms : match.hit.platforms ?? null,
      reviewScore: detail.reviewScore ?? match.hit.reviewScore ?? null,
      sourceUrl: `https://howlongtobeat.com/game/${match.hit.gameId}`,
      lastCheckedAt: now,
      updatedAt: now,
    },
  }
}

/** Single-game HLTB enrich for background job steps. */
export const enrichSingleHowLongToBeatGame = async (
  appid: number,
  gameName: string,
  options?: { applyDelay?: boolean }
): Promise<{
  checked: number
  updated: number
  failed: number
  skippedLowConfidence: number
  /** HLTB answered 429: the caller should stop its batch and back off. */
  rateLimited?: true
}> => {
  const applyDelay = options?.applyDelay ?? true
  const maybeDelay = async () => {
    if (applyDelay) {
      await delay(DELAY_MS)
    }
  }
  const result = await enrichOneGame(appid, gameName)

  if (result.status === "updated") {
    try {
      await upsertHltbSuccessRow(result.row)
      await maybeDelay()
      return { checked: 1, updated: 1, failed: 0, skippedLowConfidence: 0 }
    } catch (error) {
      console.warn(`[hltb] upsert failed appid=${appid}`, error)
      await maybeDelay()
      return { checked: 1, updated: 0, failed: 1, skippedLowConfidence: 0 }
    }
  }

  if (result.status === "skipped") {
    try {
      await upsertHltbNegativeCache(appid, gameName, `skipped: ${result.reason}`)
    } catch (error) {
      console.warn(`[hltb] Negative cache upsert failed for appid ${appid}:`, error)
    }
    await maybeDelay()
    return { checked: 1, updated: 0, failed: 0, skippedLowConfidence: 1 }
  }

  if (result.status === "retryable") {
    // No row: a transient error must neither negative-cache nor clobber an existing match.
    if (result.reason === "HLTB HTTP 429") {
      return { checked: 1, updated: 0, failed: 1, skippedLowConfidence: 0, rateLimited: true }
    }
    console.warn(`[hltb] transient failure appid=${appid}: ${result.reason}`)
    await maybeDelay()
    return { checked: 1, updated: 0, failed: 1, skippedLowConfidence: 0 }
  }

  try {
    await upsertHltbNegativeCache(appid, gameName, `failed: ${result.reason}`)
  } catch (error) {
    console.warn(`[hltb] Negative cache upsert failed for appid ${appid}:`, error)
  }
  await maybeDelay()
  return { checked: 1, updated: 0, failed: 1, skippedLowConfidence: 0 }
}
