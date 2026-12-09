import type { EnrichmentCoverage, SourceCoverage } from "@/lib/enrichment/coverage-for-appids"
import type { JobProgress } from "@/lib/jobs/types"

export const SYNC_PROGRESS_SOURCES = [
  "app_details",
  "protondb",
  "anticheat",
  "hltb",
] as const

export type SyncProgressSourceKey = (typeof SYNC_PROGRESS_SOURCES)[number]

export const SYNC_PROGRESS_SOURCE_LABELS: Record<SyncProgressSourceKey, string> = {
  app_details: "App details",
  protondb: "ProtonDB",
  anticheat: "Anti-cheat",
  hltb: "HowLongToBeat",
}

const ENRICHMENT_JOB_KINDS = new Set([
  "app_details",
  "protondb",
  "anticheat",
  "hltb",
  "achievements",
  "wishlist",
  "anticheat_catalog",
  "denuvo_catalog",
  "steamspy",
])

export type SyncStatusSourceRow = {
  key: string
  label: string
  /** Set while this source's job is re-checking games: its position in that pass. */
  refreshing?: { done: number; total: number }
  total: number
  withData: number
  processed: number
  missing: number
  percent: number
  /** Titles satisfied from bundled/global cache (no live fetch needed). */
  cachedReady?: number
  /** Titles still needing background fetch. */
  backgroundRemaining?: number
  /** Scope for enrichment denominators. */
  scope?: "library" | "enrich_pool"
  /** Some of the processed data is past its refresh age. Old data still counts as processed. */
  stale?: boolean
}

/** @deprecated Use SyncStatusSourceRow */
export type SyncProgressSource = SyncStatusSourceRow & {
  key: SyncProgressSourceKey | string
}

export type SyncProgressSnapshot = {
  enrichTotal: number
  libraryTotal: number
  cacheReadyCount: number
  backgroundRemainingCount: number
  percent: number
  processedUnits: number
  totalUnits: number
  isComplete: boolean
  /** True only while a job is working (activeJobCount > 0). */
  isActive: boolean
  activeJobCount: number
  /** Any source holds data past its refresh age; a refresh would update it. */
  stale: boolean
  /** Queue empty but one or more sources still below 100%. */
  idleIncomplete?: boolean
  incompleteSourceCount?: number
  sources: SyncStatusSourceRow[]
}

export type ActiveJobSummary = {
  kind: string
  status: string
  progress?: JobProgress
  /** Position in the job's current pass (its saved cursor over its appid list). */
  position?: { done: number; total: number }
  error?: string | null
}

// Which job refreshes which progress row (app details also carries Steam Deck status).
const SOURCE_JOB_KIND: Record<string, string> = {
  steam_wishlist: "wishlist",
  app_details: "app_details",
  steam_achievements: "achievements",
  steam_deck: "app_details",
  protondb: "protondb",
  anticheat: "anticheat",
  hltb: "hltb",
  steamspy: "steamspy",
}

/** A pending job that failed and is backing off is waiting, not working. */
const isWaitingToRetry = (job: ActiveJobSummary) => job.status === "pending" && Boolean(job.error)

/** While a job re-checks a source, the row reflects that pass instead of counting old data as done. */
const applyRunningJob = (
  source: SyncStatusSourceRow,
  running: ActiveJobSummary[]
): SyncStatusSourceRow => {
  const pos = running.find((job) => job.kind === SOURCE_JOB_KIND[source.key])?.position
  if (!pos || pos.total <= 0 || pos.done >= pos.total) return source
  const jobPercent = Math.floor((pos.done / pos.total) * 100)
  return { ...source, percent: Math.min(source.percent, jobPercent), refreshing: pos }
}

export const processedCountForSource = (source: SourceCoverage): number => {
  // A game counts as processed once it has been checked, whatever the result —
  // data, a confirmed absence, or an inconclusive/stale outcome. Only
  // never-checked ("missing") games are outstanding. This keeps every source at
  // 100% when the worker is idle, instead of HowLongToBeat lingering below
  // because some titles (multiplayer, low-confidence matches) have no run time.
  if (source.confirmedAbsent !== undefined) {
    return source.withData + source.confirmedAbsent + source.stale
  }
  return source.withData + source.stale
}

export const computeSyncProgressFromSources = (input: {
  sources: SyncStatusSourceRow[]
  enrichTotal: number
  libraryTotal?: number
  cacheReadyCount?: number
  backgroundRemainingCount?: number
  activeJobs: ActiveJobSummary[]
}): SyncProgressSnapshot => {
  const activeEnrichmentJobs = input.activeJobs.filter(
    (job) => ENRICHMENT_JOB_KINDS.has(job.kind) && !isWaitingToRetry(job)
  )
  const sources = input.sources.map((source) => applyRunningJob(source, activeEnrichmentJobs))

  const totalUnits = sources.reduce((sum, source) => sum + source.total, 0)
  const processedUnits = sources.reduce((sum, source) => sum + source.processed, 0)
  // Processed units only: a refresh pass re-checks games already counted, so mixing in its
  // position (the per-source rows do) would make the overall figure go backwards.
  const processedPercent =
    totalUnits > 0 ? Math.round((processedUnits / totalUnits) * 100) : 100
  // Never claim 100% while a job still has work in hand.
  const percent = activeEnrichmentJobs.length > 0 ? Math.min(processedPercent, 99) : processedPercent

  const allMissingDone = sources.every((source) => source.missing === 0)
  const isComplete = allMissingDone && activeEnrichmentJobs.length === 0
  // Missing or old data with an empty queue is idle, not syncing: nothing will change by itself.
  const isActive = activeEnrichmentJobs.length > 0
  const incompleteSourceCount = sources.filter(
    (source) => source.percent < 100
  ).length
  const idleIncomplete =
    activeEnrichmentJobs.length === 0 &&
    incompleteSourceCount > 0 &&
    !isComplete

  return {
    enrichTotal: input.enrichTotal,
    libraryTotal: input.libraryTotal ?? input.enrichTotal,
    cacheReadyCount: input.cacheReadyCount ?? 0,
    backgroundRemainingCount: input.backgroundRemainingCount ?? 0,
    percent: isComplete ? 100 : percent,
    processedUnits,
    totalUnits,
    isComplete,
    isActive,
    activeJobCount: activeEnrichmentJobs.length,
    stale: sources.some((source) => source.stale),
    idleIncomplete,
    incompleteSourceCount,
    sources,
  }
}

export const computeSyncProgress = (input: {
  coverage: EnrichmentCoverage
  activeJobs: ActiveJobSummary[]
  enrichTotal: number
}): SyncProgressSnapshot => {
  const sources: SyncStatusSourceRow[] = SYNC_PROGRESS_SOURCES.map((key) => {
    const row = input.coverage[key]
    const processed = processedCountForSource(row)
    const percent =
      row.total > 0 ? Math.round((processed / row.total) * 100) : 100

    return {
      key,
      label: SYNC_PROGRESS_SOURCE_LABELS[key],
      total: row.total,
      withData: row.withData,
      processed,
      missing: row.missing,
      percent,
    }
  })

  return computeSyncProgressFromSources({
    sources,
    enrichTotal: input.enrichTotal,
    libraryTotal: input.enrichTotal,
    activeJobs: input.activeJobs,
  })
}

export const formatEtaSeconds = (seconds: number | null | undefined): string | null => {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return null
  if (seconds < 60) return "< 1 min"

  const totalMinutes = Math.ceil(seconds / 60)
  if (totalMinutes < 60) return `~${totalMinutes} min`

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (minutes === 0) return `~${hours}h`
  return `~${hours}h ${minutes}m`
}

export const estimateSecondsRemaining = (
  previous: { processedUnits: number; atMs: number } | null,
  current: { processedUnits: number; totalUnits: number; atMs: number }
): number | null => {
  if (!previous) return null

  const deltaUnits = current.processedUnits - previous.processedUnits
  const deltaMs = current.atMs - previous.atMs
  if (deltaUnits <= 0 || deltaMs <= 0) return null

  const remaining = current.totalUnits - current.processedUnits
  if (remaining <= 0) return 0

  const unitsPerMs = deltaUnits / deltaMs
  return remaining / unitsPerMs / 1000
}

export const resolveEtaSeconds = (input: {
  rateEtaSeconds: number | null
  jobEtaSeconds: number | null
  isActive: boolean
  isComplete: boolean
}): number | null => {
  if (input.isComplete || !input.isActive) return null
  if (input.rateEtaSeconds != null && input.rateEtaSeconds > 0) {
    return input.rateEtaSeconds
  }
  if (input.jobEtaSeconds != null && input.jobEtaSeconds > 0) {
    return input.jobEtaSeconds
  }
  return null
}

export const estimateEtaFromActiveJobs = (
  activeJobs: Array<{
    kind: string
    progress?: JobProgress
    payload?: { cursor?: number; appids?: number[]; stats?: JobProgress }
  }>
): number | null => {
  let slowestSeconds = 0

  for (const job of activeJobs) {
    const stats = job.payload?.stats
    const progress = job.progress
    const checked =
      progress?.checked ?? stats?.checked ?? job.payload?.cursor
    const total =
      progress?.total ?? stats?.total ?? job.payload?.appids?.length

    if (checked == null || total == null || total <= checked) continue

    const secondsPerItem = SECONDS_PER_ITEM[job.kind] ?? DEFAULT_SECONDS_PER_ITEM
    slowestSeconds = Math.max(slowestSeconds, (total - checked) * secondsPerItem)
  }

  // Jobs run in parallel, so the slowest one sets the finish time.
  return slowestSeconds > 0 ? slowestSeconds : null
}

// shortcut: measured on a live run (Nov 2026); storefront-throttled kinds are far slower
// than Web API ones. Revisit if the store throttle or batch sizes change.
const SECONDS_PER_ITEM: Record<string, number> = {
  app_details: 4,
  anticheat: 16,
  steamspy: 1.1,
}
const DEFAULT_SECONDS_PER_ITEM = 0.35
