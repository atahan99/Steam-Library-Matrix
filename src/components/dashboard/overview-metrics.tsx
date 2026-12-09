"use client"

import { useDashboard } from "@/components/dashboard/dashboard-context"
import { libraryReviewAverage } from "@/lib/utils/steam-review-score"
import {
  Card,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"

export const OverviewMetrics = () => {
  const { games } = useDashboard()
  const total = games.length
  const played = games.filter((g) => g.playtimeForeverMinutes > 0).length
  const neverPlayed = total - played
  const rating = libraryReviewAverage(games)

  const metrics: { label: string; value: string; note?: string }[] = [
    { label: "Total games", value: total.toLocaleString("en-US") },
    { label: "Played games", value: played.toLocaleString("en-US") },
    { label: "Never played", value: neverPlayed.toLocaleString("en-US") },
    {
      label: "Library rating",
      value: rating ? `${rating.percent}%` : "—",
      note: rating
        ? `Avg. positive Steam reviews · ${rating.rated.toLocaleString("en-US")} rated games`
        : "Waiting for SteamSpy review data",
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {metrics.map((m) => (
        <Card key={m.label} size="sm" className="@container/card">
          <CardHeader>
            <CardDescription>{m.label}</CardDescription>
            {/* A plain <p>: CardTitle's size="sm" variant would win over text-2xl */}
            <p className="text-2xl leading-tight font-semibold tabular-nums @[250px]/card:text-3xl">
              {m.value}
            </p>
            {m.note ? <p className="text-xs text-muted-foreground">{m.note}</p> : null}
          </CardHeader>
        </Card>
      ))}
    </div>
  )
}
