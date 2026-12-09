"use client"

import { useMemo } from "react"
import {
  buildProtonTierChartData,
  countNotEnriched,
  countNotYetReleased,
  getLargestTierSummary,
  type ProtonChartFilter,
} from "@/lib/dashboard/proton-tier-chart-data"
import { useDashboardCollection } from "@/components/dashboard/dashboard-context"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { DashboardGame } from "@/types/dashboard"
import { cn } from "@/lib/utils"

type ProtonTierChartsProps = {
  games: DashboardGame[]
  selectedTier: ProtonChartFilter
  onTierSelect: (tier: ProtonChartFilter) => void
}

/** One bar per ProtonDB tier with its count and share; a bar filters the table below. */
export const ProtonTierCharts = ({
  games,
  selectedTier,
  onTierSelect,
}: ProtonTierChartsProps) => {
  const { collection } = useDashboardCollection()
  const collectionNoun = collection === "wishlist" ? "wishlist" : "library"

  const rows = useMemo(
    () => buildProtonTierChartData(games).filter((d) => d.count > 0),
    [games]
  )
  const totalGames = games.length
  const notEnriched = useMemo(() => countNotEnriched(games), [games])
  const notYetReleased = useMemo(() => countNotYetReleased(games), [games])
  const summary = useMemo(() => getLargestTierSummary(games), [games])

  if (rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Compatibility tiers</CardTitle>
          <CardDescription>
            No ProtonDB data for this {collectionNoun} yet. Refresh ProtonDB in
            Data Status.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const maxCount = Math.max(...rows.map((row) => row.count))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Compatibility tiers</CardTitle>
        <CardDescription>
          {totalGames.toLocaleString("en-US")} games in your {collectionNoun}.
          Select a tier to filter the table.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-1">
          {rows.map((row) => {
            const isPressed = selectedTier === row.tier
            const dimmed = selectedTier !== "all" && !isPressed
            const share =
              totalGames > 0 ? Math.round((row.count / totalGames) * 100) : 0
            return (
              <li key={row.tier}>
                <button
                  type="button"
                  aria-pressed={isPressed}
                  onClick={() => onTierSelect(isPressed ? "all" : row.tier)}
                  className={cn(
                    "grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-opacity hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    isPressed && "bg-muted/60",
                    dimmed && "opacity-45"
                  )}
                >
                  <span className="truncate">{row.label}</span>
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
                    {row.count.toLocaleString("en-US")}
                    <span className="text-muted-foreground"> · {share}%</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </CardContent>
      <CardFooter className="flex-col items-start gap-1 text-sm text-muted-foreground">
        {summary ? (
          <p>
            {summary.label} is the largest tier ({summary.share}% ·{" "}
            {summary.count.toLocaleString("en-US")} games).
          </p>
        ) : null}
        {notEnriched > 0 ? (
          <p className="text-xs">{notEnriched} not fetched yet</p>
        ) : null}
        {notYetReleased > 0 ? (
          <p className="text-xs">{notYetReleased} not yet released</p>
        ) : null}
        {selectedTier !== "all" ? (
          <button
            type="button"
            className="rounded-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onTierSelect("all")}
          >
            Clear filter
          </button>
        ) : null}
      </CardFooter>
    </Card>
  )
}
