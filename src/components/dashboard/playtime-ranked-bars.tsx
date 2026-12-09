"use client"

import { useGameDetail } from "@/components/dashboard/dashboard-context"
import { GameThumb } from "@/components/tables/game-cell"
import {
  sumPlaytimeMinutes,
  type PlaytimeRankDatum,
} from "@/lib/dashboard/chart-data"
import { formatPlaytime } from "@/lib/utils/format-playtime"
import { cn } from "@/lib/utils"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type PlaytimeRankedBarsProps = {
  title: string
  description: string
  data: PlaytimeRankDatum[]
  emptyMessage: string
  className?: string
}

/** Top games by playtime as ranked bars: one hue, length carries the value. */
export const PlaytimeRankedBars = ({
  title,
  description,
  data,
  emptyMessage,
  className,
}: PlaytimeRankedBarsProps) => {
  const { openGameDetail } = useGameDetail()
  const totalMinutes = sumPlaytimeMinutes(data)
  const maxMinutes = data[0]?.minutes ?? 0

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {data.length === 0
            ? emptyMessage
            : `${description} · ${formatPlaytime(totalMinutes)} in total`}
        </CardDescription>
      </CardHeader>
      {data.length > 0 ? (
        <CardContent>
          <ol className="flex flex-col gap-2.5">
            {data.map((entry, index) => (
              <li
                key={entry.appid}
                className="grid grid-cols-[1.25rem_auto_minmax(0,1fr)] items-center gap-x-2.5"
              >
                <span className="text-right text-xs tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <GameThumb iconUrl={entry.iconUrl} />
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <button
                      type="button"
                      className="link-game truncate text-left text-foreground"
                      onClick={() => openGameDetail(entry.appid)}
                      aria-label={`View details for ${entry.name}`}
                    >
                      {entry.name}
                    </button>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {formatPlaytime(entry.minutes)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted/60">
                    <div
                      className="h-full min-w-1 rounded-full bg-primary"
                      style={{
                        width: `${maxMinutes > 0 ? (entry.minutes / maxMinutes) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      ) : null}
    </Card>
  )
}
