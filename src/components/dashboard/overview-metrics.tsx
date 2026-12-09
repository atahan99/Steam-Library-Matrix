"use client"

import { useDashboard, useGameDetail } from "@/components/dashboard/dashboard-context"
import { StatCard } from "@/components/dashboard/stat-card"
import { formatCount, formatPlaytime, formatPlaytimeHoursOnly } from "@/lib/utils/format-playtime"
import { libraryReviewAverage } from "@/lib/utils/steam-review-score"

/** One row of overview figures. Total and played counts live in the hero's progress bar. */
export const OverviewMetrics = () => {
  const { games } = useDashboard()
  const { openGameDetail } = useGameDetail()

  const playedGames = games.filter((g) => g.playtimeForeverMinutes > 0)
  const totalMinutes = playedGames.reduce((s, g) => s + g.playtimeForeverMinutes, 0)
  const mostPlayed = playedGames.reduce<(typeof games)[number] | null>(
    (top, g) => (!top || g.playtimeForeverMinutes > top.playtimeForeverMinutes ? g : top),
    null
  )
  const rating = libraryReviewAverage(games)

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard
        title="Hours on record"
        value={formatPlaytimeHoursOnly(totalMinutes)}
        description="All-time playtime"
      />
      <StatCard
        title="Average playtime"
        value={
          playedGames.length > 0
            ? formatPlaytime(Math.round(totalMinutes / playedGames.length))
            : "—"
        }
        description="Per played game"
      />
      <StatCard
        title="Most played game"
        value={
          mostPlayed ? (
            <button
              type="button"
              className="link-game line-clamp-2 max-w-full text-left text-base leading-snug text-foreground"
              onClick={() => openGameDetail(mostPlayed.appid)}
              aria-label={`Open details for ${mostPlayed.name}`}
              title={mostPlayed.name}
            >
              {mostPlayed.name}
            </button>
          ) : (
            "—"
          )
        }
        description={
          mostPlayed
            ? `${formatPlaytimeHoursOnly(mostPlayed.playtimeForeverMinutes)} played`
            : "No playtime recorded yet"
        }
      />
      <StatCard
        title="Library rating"
        value={rating ? `${rating.percent}%` : "—"}
        description={
          rating
            ? `Positive reviews, ${formatCount(rating.rated)} rated games`
            : "Waiting for SteamSpy review data"
        }
      />
    </div>
  )
}
