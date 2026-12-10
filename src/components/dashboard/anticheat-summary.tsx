"use client"

import { useMemo } from "react"
import { useDashboard } from "@/components/dashboard/dashboard-context"
import { RankedBarList } from "@/components/dashboard/ranked-bar-list"
import { computeAwacyLibraryStats } from "@/lib/anticheat/stats"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatCount } from "@/lib/utils/format-playtime"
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

/** One bar per AWACY status, largest first; a bar filters the table. */
export const AwacyStatusBars = ({ games, selected, onSelect }: AwacyStatusBarsProps) => {
  const stats = useMemo(() => computeAwacyLibraryStats(games), [games])
  const rows = STATUS_ITEMS.map((item) => ({
    ...item,
    count: stats.statuses[item.key],
  }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)

  if (rows.length === 0) return null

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
        <RankedBarList
          rows={rows.map((row) => ({
            value: row.status,
            label: row.status,
            count: row.count,
            fill: row.fill,
          }))}
          total={stats.listedInAwacy}
          selected={selected}
          onSelect={onSelect}
        />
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
