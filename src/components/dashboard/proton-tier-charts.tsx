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
import { RankedBarList } from "@/components/dashboard/ranked-bar-list"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { DashboardGame } from "@/types/dashboard"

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
        <RankedBarList
          rows={rows.map((row) => ({
            value: row.tier,
            label: row.label,
            count: row.count,
            fill: row.fill,
          }))}
          total={totalGames}
          selected={selectedTier}
          onSelect={onTierSelect}
        />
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
