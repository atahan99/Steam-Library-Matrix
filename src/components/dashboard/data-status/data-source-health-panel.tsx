"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { describeSourceHealthMessage } from "@/lib/dashboard/source-health-message"
import { formatCount } from "@/lib/utils/format-playtime"
import { formatDateTimeDisplay } from "@/lib/utils/format-datetime"
import { cn } from "@/lib/utils"
import type { SourceHealthEntry } from "@/types/dashboard"

const SOURCE_LABELS: Record<string, string> = {
  anticheat_catalog: "Anti-cheat catalogs",
  denuvo_catalog: "Denuvo Anti-Tamper catalog",
  anticheat: "Anti-cheat (profile link)",
  macos_compat: "Mac compatibility",
}

const statusLabel = (status: string): string => {
  switch (status) {
    case "partial":
      return "Partial"
    case "failed":
      return "Failed"
    case "running":
      return "Running"
    default:
      return status
  }
}

const statusBadgeClass = (status: string): string => {
  switch (status) {
    case "partial":
      return "border-status-warn/40 bg-status-warn/10 text-status-warn"
    case "failed":
      return "border-destructive/40 bg-destructive/10 text-destructive"
    case "running":
      return "border-primary/40 bg-primary/10 text-primary"
    default:
      return ""
  }
}

type DataSourceHealthPanelProps = {
  entries: SourceHealthEntry[]
}

export const DataSourceHealthPanel = ({
  entries,
}: DataSourceHealthPanelProps) => {
  if (entries.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data sources</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          No refresh history yet. Run a catalog sync from Data Status to record
          source health.
        </CardContent>
      </Card>
    )
  }

  // Success is the normal case: say it once and badge only the rows that need attention.
  const allSucceeded = entries.every((entry) => entry.status === "success")

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Data sources</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-0 divide-y divide-border/60">
        {allSucceeded ? (
          <p className="pb-3 text-sm text-status-ok">
            {entries.length === 1
              ? "The last run finished successfully"
              : `All ${formatCount(entries.length)} sources ran successfully`}
          </p>
        ) : null}
        {entries.map((entry) => {
          const label =
            SOURCE_LABELS[entry.source] ?? entry.source.replaceAll("_", " ")
          const lastRun = entry.finished_at ?? entry.started_at

          return (
            <div
              key={entry.source}
              className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
            >
              <div className="min-w-0 flex flex-col gap-1">
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground">
                  Last run:{" "}
                  {lastRun ? formatDateTimeDisplay(lastRun) : "—"}
                </p>
                {entry.message ? (
                  <p className="text-xs text-muted-foreground">
                    {describeSourceHealthMessage(entry.message)}
                  </p>
                ) : null}
              </div>
              {entry.status === "success" ? null : (
                <Badge
                  variant="outline"
                  className={cn("w-fit shrink-0", statusBadgeClass(entry.status))}
                >
                  {statusLabel(entry.status)}
                </Badge>
              )}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
