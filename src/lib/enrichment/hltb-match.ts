import type { HltbDetail, HltbSearchHit } from "@/lib/enrichment/hltb-client"
import { calculateMatchConfidence } from "@/lib/utils/matching"
import { normalizeGameTitle } from "@/lib/utils/normalize-game-name"

export const HLTB_MIN_CONFIDENCE = 0.55
export const HLTB_NAME_ACCEPT_CONFIDENCE = 0.72
export const HLTB_BASE_TITLE_ACCEPT_CONFIDENCE = 0.62

export const EDITION_STOPWORDS = new Set([
  "edition",
  "goty",
  "of",
  "the",
  "definitive",
  "remastered",
  "enhanced",
  "deluxe",
  "ultimate",
  "complete",
  "directors",
  "director",
  "cut",
  "jotunn",
  "scholar",
  "premium",
  "special",
  "bundle",
  "hd",
  "recut",
  "recharged",
  "renewal",
  "redux",
  "reboot",
  "collection",
  "anthology",
  "trilogy",
  "upgrade",
  "expansion",
  "reloaded",
  "reborn",
  "revamped",
  "extended",
  "version",
  "remaster",
])

// Also real title words ("Hogwarts Legacy"): edition words only right before "edition".
const EDITION_QUALIFIERS = new Set([
  "anniversary",
  "gold",
  "classic",
  "legacy",
  "original",
])

const isEditionQualifier = (token: string) =>
  EDITION_QUALIFIERS.has(token) || /^\d+(st|nd|rd|th)$/.test(token)

const cleanDisplayName = (name: string) =>
  name.replace(/[™®©]/g, "").replace(/\s+/g, " ").trim()

const tokenize = (name: string) =>
  normalizeGameTitle(name)
    .replace(/\bgame of the year\b/g, "goty")
    .split(" ")
    .filter(Boolean)

const stripEditionTokens = (tokens: string[]): string[] => {
  const kept: string[] = []
  let beforeEdition = false
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i]
    if (token === "edition") beforeEdition = true
    if (
      EDITION_STOPWORDS.has(token) ||
      (beforeEdition && isEditionQualifier(token))
    ) {
      continue
    }
    beforeEdition = false
    kept.unshift(token)
  }
  return kept
}

const isEditionPhrase = (tokens: string[]) =>
  tokens.length > 0 && stripEditionTokens(tokens).length === 0

// Roman numerals and number words, so "Civilization 5" equals "Civilization V" and
// "Episode One" differs from "Episode Two". "i" is left out: it is usually the pronoun.
const NUMERALS = new Map(
  "ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi"
    .split(" ")
    .map((roman, index): [string, string] => [roman, String(index + 2)])
    .concat(
      "one two three four five six seven eight nine ten"
        .split(" ")
        .map((word, index): [string, string] => [word, String(index + 1)])
    )
)

const stripLeadingArticle = (name: string) =>
  name.replace(/^the\s+/i, "").trim()

export const stripEditionSuffix = (name: string): string => {
  let s = cleanDisplayName(name)

  s = s
    .replace(
      /\((?:(?:19|20)\d{2}|[^)]*(?:edition|goty|remastered|definitive|enhanced|deluxe|ultimate|complete|anniversary|directors cut|gold|premium|hd|jotunn)[^)]*)\)/gi,
      ""
    )
    .trim()

  const colonIdx = s.indexOf(":")
  if (colonIdx > 0) {
    const left = s.slice(0, colonIdx).trim()
    if (isEditionPhrase(tokenize(s.slice(colonIdx + 1)))) {
      s = left
    }
  }

  const dashMatch = s.match(/^(.+?)\s[-–—]\s.+$/)
  if (dashMatch?.[1]) {
    const left = dashMatch[1].trim()
    if (isEditionPhrase(tokenize(s.slice(left.length)))) {
      s = left
    }
  }

  // Cut the longest trailing run of edition words, always keeping the first word.
  const words = s.split(" ")
  for (let keep = 1; keep < words.length; keep++) {
    if (stripEditionTokens(tokenize(words.slice(keep).join(" "))).length === 0) {
      return words.slice(0, keep).join(" ").trim()
    }
  }

  return s
}

export const stripSubtitle = (name: string): string | null => {
  const cleaned = cleanDisplayName(name)
  const colonIdx = cleaned.indexOf(":")
  if (colonIdx <= 0) return null

  const left = cleaned.slice(0, colonIdx).trim()
  const rightTokens = tokenize(cleaned.slice(colonIdx + 1))
  if (rightTokens.length === 0 || !left) return null
  if (isEditionPhrase(rightTokens)) return null

  return left
}

export const getBaseTitle = (name: string): string =>
  stripEditionTokens(tokenize(stripEditionSuffix(name))).join(" ")

/** Base title with numerals in one spelling: for comparing, not for searching. */
const baseKey = (name: string): string =>
  getBaseTitle(name)
    .split(" ")
    .map((token) => NUMERALS.get(token) ?? token)
    .join(" ")

const numeralsOf = (name: string): string =>
  baseKey(name)
    .split(" ")
    .filter((token) => /^\d+$/.test(token))
    .sort()
    .join(",")

const tokenOverlapRatio = (left: string, right: string): number => {
  const leftTokens = new Set(tokenize(left))
  const rightTokens = new Set(tokenize(right))
  if (leftTokens.size === 0 || rightTokens.size === 0) return 0

  const intersection = [...leftTokens].filter((token) =>
    rightTokens.has(token)
  ).length

  return intersection / Math.max(leftTokens.size, rightTokens.size)
}

export const isEditionVariant = (steamName: string, hltbName: string): boolean => {
  const steamBase = baseKey(steamName)
  return Boolean(steamBase) && steamBase === baseKey(hltbName)
}

export type HltbMatchResult =
  | {
      ok: true
      hit: HltbSearchHit
      confidence: number
      matchedBySteamId: boolean
    }
  | {
      ok: false
      reason: "no_results" | "low_confidence"
      bestConfidence?: number
    }

const scoreHltbHit = (
  hit: HltbSearchHit,
  steamAppid: number,
  steamName: string
): number => {
  const normalizedSteam = normalizeGameTitle(steamName)
  const nameConfidence = calculateMatchConfidence(steamName, hit.gameName)
  const overlap = tokenOverlapRatio(steamName, hit.gameName)
  const steamBase = baseKey(steamName)
  const hitBase = baseKey(hit.gameName)
  const baseBoost =
    steamBase && hitBase && steamBase === hitBase ? 0.15 : 0

  let score = nameConfidence * 0.65 + overlap * 0.35 + baseBoost

  if (overlap < 0.45 && nameConfidence < 0.9) {
    score *= 0.75
  }

  // "WRC 7" vs "WRC 7: World Rally Championship"; one bare word ("Doom") is too ambiguous to trust.
  const hitTitle = cleanDisplayName(hit.gameName).match(/^(.+?)(?::|\s[-–—]\s)/)?.[1]
  if (
    hitTitle &&
    normalizeGameTitle(hitTitle) === normalizedSteam &&
    (normalizedSteam.includes(" ") || /\d/.test(normalizedSteam))
  ) {
    score = Math.max(score, HLTB_NAME_ACCEPT_CONFIDENCE)
  }

  // A different number is a different game: "Portal" vs "Portal 2", "V" vs "X".
  if (numeralsOf(steamName) !== numeralsOf(hit.gameName)) {
    score *= 0.4
  }

  if (hit.profileSteam && hit.profileSteam !== steamAppid) {
    score *= 0.4
  }

  return Math.min(1, score)
}

export const pickBestHltbHit = (
  hits: HltbSearchHit[],
  steamAppid: number,
  steamName: string
): HltbMatchResult => {
  if (!hits.length) {
    return { ok: false, reason: "no_results" }
  }

  const steamMatch = hits.find((h) => h.profileSteam === steamAppid)
  if (steamMatch) {
    return {
      ok: true,
      hit: steamMatch,
      confidence: 1,
      matchedBySteamId: true,
    }
  }

  const exactName = hits.find(
    (h) => calculateMatchConfidence(steamName, h.gameName) === 1
  )
  if (exactName) {
    return {
      ok: true,
      hit: exactName,
      confidence: 1,
      matchedBySteamId: false,
    }
  }

  const steamBase = baseKey(steamName)
  const baseTitleHit = steamBase
    ? hits.find((h) => baseKey(h.gameName) === steamBase)
    : undefined
  if (baseTitleHit) {
    return {
      ok: true,
      hit: baseTitleHit,
      confidence: Math.max(
        0.82,
        scoreHltbHit(baseTitleHit, steamAppid, steamName)
      ),
      matchedBySteamId: false,
    }
  }

  let best: HltbSearchHit | null = null
  let bestScore = 0

  for (const hit of hits) {
    const score = scoreHltbHit(hit, steamAppid, steamName)
    const isBetter =
      score > bestScore + 0.02 ||
      (Math.abs(score - bestScore) <= 0.02 &&
        hit.compAllCount > (best?.compAllCount ?? 0))
    if (isBetter) {
      bestScore = score
      best = hit
    }
  }

  if (!best || bestScore < HLTB_MIN_CONFIDENCE) {
    return {
      ok: false,
      reason: "low_confidence",
      bestConfidence: bestScore,
    }
  }

  return {
    ok: true,
    hit: best,
    confidence: bestScore,
    matchedBySteamId: false,
  }
}

export const buildSearchQuery = (steamName: string) => {
  const stripped = cleanDisplayName(steamName)
  if (!stripped) return ""
  return normalizeGameTitle(stripped) || stripped
}

export const resolveHltbSearchQueries = (steamName: string): string[] => {
  const cleaned = cleanDisplayName(steamName)
  const editionStripped = stripEditionSuffix(cleaned)
  const subtitle = stripSubtitle(cleaned)
  const baseTitle = getBaseTitle(cleaned)

  const candidates = [
    buildSearchQuery(cleaned),
    buildSearchQuery(editionStripped),
    subtitle ? buildSearchQuery(subtitle) : "",
    baseTitle ? buildSearchQuery(baseTitle) : "",
    baseTitle ? buildSearchQuery(stripLeadingArticle(baseTitle)) : "",
  ]

  return [...new Set(candidates.filter(Boolean))]
}

export type HltbDetailAcceptance =
  | {
      ok: true
      confidence: number
      via: "steam_id" | "edition_variant" | "base_title" | "search_confidence"
    }
  | { ok: false; reason: string }

export const evaluateHltbDetailAcceptance = (
  appid: number,
  steamName: string,
  match: Extract<HltbMatchResult, { ok: true }>,
  detail: Pick<HltbDetail, "gameName" | "profileSteam">
): HltbDetailAcceptance => {
  if (detail.profileSteam === appid) {
    return { ok: true, confidence: 1, via: "steam_id" }
  }

  // Same title apart from edition words: old games have several Steam apps
  // (BioShock and BioShock Remastered) and HLTB links only one of them.
  if (isEditionVariant(steamName, detail.gameName)) {
    const confidence = Math.min(
      0.95,
      Math.max(0.85, calculateMatchConfidence(steamName, detail.gameName))
    )
    return { ok: true, confidence, via: "edition_variant" }
  }

  // A different title that HLTB links to another Steam app is a different game.
  if (detail.profileSteam) {
    return {
      ok: false,
      reason: `steam id mismatch (HLTB links ${detail.profileSteam})`,
    }
  }

  const steamBase = getBaseTitle(steamName)
  const detailBase = getBaseTitle(detail.gameName)
  if (
    steamBase &&
    detailBase &&
    steamBase === detailBase &&
    match.confidence >= HLTB_BASE_TITLE_ACCEPT_CONFIDENCE
  ) {
    return {
      ok: true,
      confidence: Math.max(match.confidence, 0.84),
      via: "base_title",
    }
  }

  if (match.confidence >= HLTB_NAME_ACCEPT_CONFIDENCE) {
    return {
      ok: true,
      confidence: match.confidence,
      via: "search_confidence",
    }
  }

  return {
    ok: false,
    reason: `low confidence without steam id (${(match.confidence * 100).toFixed(0)}%)`,
  }
}

/** Would the matcher accept this HLTB title for the Steam name on names alone? */
export const isAcceptableHltbName = (
  steamName: string,
  hltbName: string
): boolean => {
  const hit: HltbSearchHit = {
    gameId: "",
    gameName: hltbName,
    profileSteam: null,
    compMainSeconds: null,
    compPlusSeconds: null,
    comp100Seconds: null,
    compAllSeconds: null,
    compAllCount: 0,
  }
  const match = pickBestHltbHit([hit], 0, steamName)
  return match.ok && evaluateHltbDetailAcceptance(0, steamName, match, hit).ok
}
