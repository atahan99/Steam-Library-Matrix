"use client"

import { useMemo } from "react"
import { useDashboard } from "@/components/dashboard/dashboard-context"
import { computeAwacyLibraryStats } from "@/lib/anticheat/stats"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatCount } from "@/lib/utils/format-playtime"
import { cn } from "@/lib/utils"
import type { DashboardGame } from "@/types/dashboard"

// Same tokens the status badges in the table use.
const STATUS_ITEMS = [
  { key: "supported", status: "Supported", fill: "var(--awacy-supported)" },
  { key: "running", status: "Running", fill: "var(--awacy-running)" },
  { key: "planned", status: "Planned", fill: "var(--awacy-planned)" },
  { key: "broken", status: "Broken", fill: "var(--awacy-broken)" },
  { key: "denied", status: "Denied", fill: "var(--awacy-denied)" },
] as const

type AwacyStatusBarsProps = {
  games: DashboardGame[]
  /** An AWACY status, or "all". */
  selected: string
  onSelect: (status: string) => void
}

/** One bar per AWACY status, largest first; a bar filters the table. Same pattern as the ProtonDB tier card. */
export const AwacyStatusBars = ({ games, selected, onSelect }: AwacyStatusBarsProps) => {
  const stats = useMemo(() => computeAwacyLibraryStats(games), [games])
  const rows = STATUS_ITEMS.map((item) => ({
    ...item,
    count: stats.statuses[item.key],
  }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)

  if (rows.length === 0) return null

  const maxCount = rows[0].count

  return (
    <Card>
      <CardHeader>
        <CardTitle>Linux anti-cheat status</CardTitle>
        <CardDescription>
          {formatCount(stats.listedInAwacy)} game
          {stats.listedInAwacy === 1 ? "" : "s"} listed on{" "}
          <a
            href="https://areweanticheatyet.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            Are We Anti-Cheat Yet
          </a>
          . Select a status to filter the table.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-1">
          {rows.map((row) => {
            const isPressed = selected === row.status
            const dimmed = selected !== "all" && !isPressed
            const share = Math.round((row.count / stats.listedInAwacy) * 100)
            return (
              <li key={row.key}>
                <button
                  type="button"
                  aria-pressed={isPressed}
                  onClick={() => onSelect(isPressed ? "all" : row.status)}
                  className={cn(
                    "grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-opacity hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    isPressed && "bg-muted/60",
                    dimmed && "opacity-45"
                  )}
                >
                  <span className="truncate">{row.status}</span>
                  <span className="h-3 overflow-hidden rounded-sm bg-muted/60">
                    <span
                      className="block h-full min-w-1 rounded-sm"
                      style={{
                        width: `${(row.count / maxCount) * 100}%`,
                        backgroundColor: row.fill,
                      }}
                    />
                  </span>
                  <span className="w-24 text-right tabular-nums">
                    {formatCount(row.count)}
                    <span className="text-muted-foreground"> · {share}%</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

export const AntiCheatSummary = ({ levvvelEnabled }: { levvvelEnabled: boolean }) => {
  const { games } = useDashboard()
  const stats = useMemo(() => computeAwacyLibraryStats(games), [games])

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs dark:*:data-[slot=card]:bg-card">
        <Card className="@container/card">
          <CardHeader>
            <CardDescription>Your library</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {formatCount(stats.totalLibrary)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="@container/card">
          <CardHeader>
            <CardDescription>In AWACY</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {formatCount(stats.listedInAwacy)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="@container/card">
          <CardHeader>
            <CardDescription>Not listed</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {formatCount(stats.notListed)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="@container/card">
          <CardHeader>
            <CardDescription>Kernel AC (Levvvel)</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {levvvelEnabled || stats.kernelLevel > 0
                ? formatCount(stats.kernelLevel)
                : "Not checked"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
