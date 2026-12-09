"use client"

import { useEffect } from "react"
import { RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useSyncStatus } from "@/hooks/use-sync-status"
import { cn } from "@/lib/utils"
import { formatCount } from "@/lib/utils/format-playtime"

type DashboardStatusButtonProps = {
  steamid: string
  /** Formatted time of the last library import, shown in the idle state. */
  lastSynced?: string
  refreshKey?: number
  refreshing?: boolean
  onRefresh: () => void
  onJobsComplete?: () => void
}

export const DashboardStatusButton = ({
  steamid,
  lastSynced,
  refreshKey = 0,
  refreshing = false,
  onRefresh,
  onJobsComplete,
}: DashboardStatusButtonProps) => {
  const status = useSyncStatus(steamid)
  const {
    refresh,
    justCompleted,
    loading,
    enrichTotal,
    activeJobCount,
    isComplete,
    etaLabel,
    etaPending,
    percent,
    cacheReadyCount,
    backgroundRemainingCount,
    sources,
    incompleteSourceCount,
  } = status
  // Newer sync-status responses may flag data older than its refresh window.
  const stale = (status as { stale?: boolean }).stale === true

  useEffect(() => {
    if (refreshKey > 0) {
      void refresh()
    }
  }, [refreshKey, refresh])

  useEffect(() => {
    if (justCompleted) {
      onJobsComplete?.()
    }
  }, [justCompleted, onJobsComplete])

  const hasProgress = !loading && enrichTotal > 0
  const isSyncing = refreshing || activeJobCount > 0

  // Idle shows a state, not a number: a bare percentage reads as "still working".
  const label = loading
    ? "Status"
    : isSyncing
      ? hasProgress
        ? `Syncing ${percent}%`
        : "Syncing"
      : stale
        ? "Refresh available"
        : isComplete || !hasProgress
          ? "Up to date"
          : "Partly synced"

  const detail = isSyncing
    ? etaLabel
      ? `${etaLabel} remaining`
      : etaPending
        ? "Estimating time remaining…"
        : `${activeJobCount} background job${activeJobCount === 1 ? "" : "s"} running`
    : stale
      ? "Some data is older than its refresh window."
      : isComplete || !hasProgress
        ? lastSynced
          ? `Library imported ${lastSynced}`
          : "All sources synced"
        : `${incompleteSourceCount ?? 0} source${(incompleteSourceCount ?? 0) === 1 ? "" : "s"} did not finish. Sync again, or refresh one source in Data Status.`

  const tone = isSyncing
    ? "text-primary"
    : stale || !(isComplete || !hasProgress)
      ? "text-status-warn"
      : "text-status-ok"

  // Finished sources all read "Done"; only the ones still working are worth a row each.
  const pendingSources = sources.filter(
    (source) => source.refreshing || source.percent < 100
  )

  const renderSourceList = (list: typeof sources) => (
    <ul className="divide-y divide-border/60 border-y border-border/60">
      {list.map((source) => (
        <li
          key={source.key}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-1.5 text-xs"
        >
          <span className="truncate">{source.label}</span>
          <span className="text-right tabular-nums text-muted-foreground">
            {source.refreshing
              ? `Refreshing ${formatCount(source.refreshing.done)}/${formatCount(source.refreshing.total)}`
              : source.percent >= 100
                ? "Done"
                : `${formatCount(source.processed)}/${formatCount(source.total)}`}
          </span>
        </li>
      ))}
    </ul>
  )

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            aria-label={`Sync status: ${label}`}
          />
        }
      >
        <RefreshCw
          className={cn(isSyncing && "animate-spin motion-reduce:animate-none")}
          aria-hidden
        />
        <span className="hidden tabular-nums sm:inline" aria-live="polite">
          {label}
        </span>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-3"
      >
        <div>
          <p className={cn("text-sm font-medium", tone)}>{label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>
        </div>

        {hasProgress ? (
          <>
            {isSyncing ? (
              <div
                className="h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall sync progress"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none"
                  style={{ width: `${percent}%` }}
                />
              </div>
            ) : null}

            {isSyncing && cacheReadyCount > 0 ? (
              <p className="text-xs text-muted-foreground">
                About {formatCount(cacheReadyCount)} games were already
                in the local database
                {backgroundRemainingCount > 0
                  ? `, ${formatCount(backgroundRemainingCount)} still to fetch`
                  : ""}
                .
              </p>
            ) : null}

            {pendingSources.length === 0 ? (
              <details className="group text-xs">
                <summary className="flex cursor-pointer list-none justify-between gap-3 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <span>
                    {sources.length === 1
                      ? "The source is up to date"
                      : `All ${sources.length} sources are up to date`}
                  </span>
                  <span className="shrink-0 text-primary group-open:hidden">Show details</span>
                  <span className="hidden shrink-0 text-primary group-open:inline">Hide details</span>
                </summary>
                <div className="mt-2">{renderSourceList(sources)}</div>
              </details>
            ) : (
              <>
                {renderSourceList(pendingSources)}
                {sources.length > pendingSources.length ? (
                  <p className="text-xs text-muted-foreground">
                    {sources.length - pendingSources.length} other{" "}
                    {sources.length - pendingSources.length === 1
                      ? "source is"
                      : "sources are"}{" "}
                    up to date.
                  </p>
                ) : null}
              </>
            )}
          </>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Button onClick={onRefresh} disabled={refreshing} className="w-full">
            <RefreshCw
              className={cn(
                refreshing && "animate-spin motion-reduce:animate-none"
              )}
              aria-hidden
            />
            {refreshing ? "Starting…" : "Sync now"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Re-imports your library from Steam and refreshes every data source.
            This can take a while.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  )
}
