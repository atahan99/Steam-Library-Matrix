"use client"

import { BacklogAddToggle } from "@/components/dashboard/backlog-context"
import {
  useDashboard,
  useGameDetail,
} from "@/components/dashboard/dashboard-context"
import { StatCard } from "@/components/dashboard/stat-card"
import { GameCell } from "@/components/tables/game-cell"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  getAlmostThere,
  getBacklogStats,
  getHiddenGems,
  getOldestUnplayed,
  getQuickWins,
} from "@/lib/dashboard/backlog"
import { formatHltbMinutes } from "@/lib/dashboard/game-detail-display"
import { formatCount } from "@/lib/utils/format-playtime"
import { steamReviewScore } from "@/lib/utils/steam-review-score"
import type { DashboardGame } from "@/types/dashboard"

const LIST_LIMIT = 50

type BacklogListCardProps = {
  title: string
  description: string
  games: DashboardGame[]
  renderMeta: (game: DashboardGame) => React.ReactNode
  emptyMessage: string
}

const BacklogListCard = ({
  title,
  description,
  games,
  renderMeta,
  emptyMessage,
}: BacklogListCardProps) => {
  const { openGameDetail } = useGameDetail()

  return (
    <Card className="flex h-full min-h-0 flex-col">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col">
        {games.length === 0 ? (
          <p className="flex flex-1 items-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <div
            className="flex max-h-72 flex-col gap-3 overflow-y-auto pr-2 [scrollbar-gutter:stable]"
            role="list"
            aria-label={title}
            tabIndex={0}
          >
            {games.map((game) => (
              <div
                key={game.appid}
                role="listitem"
                className="flex items-center justify-between gap-2"
              >
                <GameCell
                  appid={game.appid}
                  name={game.name}
                  iconUrl={game.iconUrl}
                  storeUrl={game.storeUrl}
                  className="min-w-0 flex-1"
                  onOpenDetail={openGameDetail}
                />
                <div className="flex shrink-0 items-center gap-1">
                  <span className="text-sm tabular-nums text-muted-foreground">
                    {renderMeta(game)}
                  </span>
                  <BacklogAddToggle appid={game.appid} />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

const formatReleaseYear = (game: DashboardGame): string => {
  const raw = game.steamDetails?.releaseDate?.date
  if (!raw) return "—"
  const year = new Date(raw).getFullYear()
  return Number.isNaN(year) ? "—" : String(year)
}

export const BacklogInsights = () => {
  const { games } = useDashboard()
  const stats = getBacklogStats(games)
  const quickWins = getQuickWins(games, LIST_LIMIT)
  const almostThere = getAlmostThere(games, LIST_LIMIT)
  const oldestUnplayed = getOldestUnplayed(games, LIST_LIMIT)
  const hiddenGems = getHiddenGems(games, LIST_LIMIT)

  return (
    <section className="flex flex-col gap-4" aria-label="Backlog insights">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Never played"
          value={stats.neverPlayedCount}
          description={`${stats.neverPlayedPercent}% of ${formatCount(stats.ownedCount)} owned games`}
        />
        <StatCard
          title="Hours to clear"
          value={`${formatCount(stats.hoursToClear)}h`}
          description={`Main story for ${formatCount(stats.clearableCount)} unplayed games with HLTB data`}
        />
        <StatCard
          title="At your pace"
          value={stats.yearsToClear === null ? "—" : `${stats.yearsToClear} yr`}
          description={
            stats.yearsToClear === null
              ? "No playtime in the last two weeks"
              : `${stats.weeklyHours}h/week over the last two weeks`
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
        <BacklogListCard
          title="Quick wins"
          description="Unplayed and short enough to finish in an evening"
          games={quickWins}
          renderMeta={(game) => formatHltbMinutes(game.hltb?.mainStoryMinutes)}
          emptyMessage="No short unplayed games with HowLongToBeat data yet."
        />
        <BacklogListCard
          title="Almost there"
          description="More than half the achievements already unlocked"
          games={almostThere}
          renderMeta={(game) => `${game.achievements?.completionPercent ?? 0}%`}
          emptyMessage="No games between 50% and 99% achievement completion."
        />
        <BacklogListCard
          title="Hidden gems"
          description="Unplayed games with the best reviews in your library"
          games={hiddenGems}
          renderMeta={(game) =>
            `${steamReviewScore(game.steamspy?.positive, game.steamspy?.negative)?.percent ?? 0}%`
          }
          emptyMessage="No unplayed games with strong Steam reviews yet. SteamSpy may still be filling in."
        />
        <BacklogListCard
          title="Gathering dust"
          description="Oldest unplayed games in your library"
          games={oldestUnplayed}
          renderMeta={formatReleaseYear}
          emptyMessage="No never-played games found."
        />
      </div>
    </section>
  )
}
