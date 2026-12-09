"use client"

import { useMemo } from "react"
import {
  buildGenreChartData,
  getLargestGenreByCount,
  getLargestGenreByPlaytime,
  type GenreChartDatum,
  type GenreChartFilter,
  type GenreMode,
} from "@/lib/dashboard/genre-chart-data"
import { useDashboardCollection } from "@/components/dashboard/dashboard-context"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatCount, formatPlaytime } from "@/lib/utils/format-playtime"
import type { DashboardGame } from "@/types/dashboard"
import { cn } from "@/lib/utils"

type GenreRankedBarsProps = {
  title: string
  /** One-line insight shown under the title. */
  summary: string
  /** Extra context for the footer, before the filter hint. */
  note?: string
  data: GenreChartDatum[]
  dataKey: "count" | "playtimeMinutes"
  formatValue: (value: number) => string
  /** Spoken value for a bar, e.g. "473 games". */
  describeValue: (value: number) => string
  selectedGenre: GenreChartFilter
  onGenreSelect: (genre: GenreChartFilter) => void
  emptyDescription: string
}

/** Ranked horizontal bars: one hue, length carries the value, each bar filters the table. */
const GenreRankedBars = ({
  title,
  summary,
  note,
  data,
  dataKey,
  formatValue,
  describeValue,
  selectedGenre,
  onGenreSelect,
  emptyDescription,
}: GenreRankedBarsProps) => {
  const rows = useMemo(
    () =>
      data.filter((d) => d[dataKey] > 0).sort((a, b) => b[dataKey] - a[dataKey]),
    [data, dataKey]
  )
  const max = rows[0]?.[dataKey] ?? 0

  if (rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            {emptyDescription}. Enrich Steam app details from Data Status to
            populate genres.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{summary}</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-0.5">
          {rows.map((row) => {
            const isSelected = selectedGenre === row.genre
            const isDimmed = selectedGenre !== "all" && !isSelected
            return (
              <li key={row.genre}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${row.label}, ${describeValue(row[dataKey])}`}
                  onClick={() => onGenreSelect(isSelected ? "all" : row.genre)}
                  className={cn(
                    "grid w-full cursor-pointer grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] items-center gap-x-3 rounded-md px-1.5 py-1 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                    isDimmed && "opacity-40",
                    isSelected && "bg-muted/50"
                  )}
                >
                  <span className="truncate">{row.label}</span>
                  <span className="flex min-w-0 items-center gap-2">
                    {/* The calc leaves room for the value label after the longest bar. */}
                    <span
                      className="h-3 min-w-0.5 rounded-sm bg-primary"
                      style={{
                        width: `calc((100% - 6rem) * ${max > 0 ? row[dataKey] / max : 0})`,
                      }}
                      aria-hidden
                    />
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {formatValue(row[dataKey])}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </CardContent>
      <CardFooter className="flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {note ? <p className="basis-full text-xs">{note}</p> : null}
        <p>
          {selectedGenre !== "all"
            ? `Filtering: ${selectedGenre}`
            : "Click a bar to filter the table"}
        </p>
        {selectedGenre !== "all" ? (
          <button
            type="button"
            className="cursor-pointer rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => onGenreSelect("all")}
          >
            Clear filter
          </button>
        ) : null}
      </CardFooter>
    </Card>
  )
}

type GenreChartsProps = {
  games: DashboardGame[]
  selectedGenre: GenreChartFilter
  onGenreSelect: (genre: GenreChartFilter) => void
  mode?: GenreMode
}

export const GenreCharts = ({
  games,
  selectedGenre,
  onGenreSelect,
  mode = "genres",
}: GenreChartsProps) => {
  const noun = mode === "tags" ? "tag" : "genre"
  const { collection } = useDashboardCollection()
  const collectionNoun = collection === "wishlist" ? "wishlist" : "library"

  const chartData = useMemo(() => buildGenreChartData(games, mode), [games, mode])
  const countSummary = useMemo(() => getLargestGenreByCount(games, mode), [games, mode])
  const playtimeSummary = useMemo(
    () => getLargestGenreByPlaytime(games, mode),
    [games, mode]
  )

  const describeCount = (count: number) =>
    `${formatCount(count)} ${count === 1 ? "game" : "games"}`

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <GenreRankedBars
        title={`Games by ${noun}`}
        summary={
          countSummary
            ? `${countSummary.label} leads your ${collectionNoun} (${countSummary.share}% · ${describeCount(countSummary.count)})`
            : `Genre tags across your Steam ${collectionNoun}`
        }
        data={chartData}
        dataKey="count"
        formatValue={formatCount}
        describeValue={describeCount}
        selectedGenre={selectedGenre}
        onGenreSelect={onGenreSelect}
        emptyDescription={`No games in ${collectionNoun} yet`}
      />

      <GenreRankedBars
        title={`Playtime by ${noun}`}
        summary={
          playtimeSummary
            ? `${playtimeSummary.label} has the most playtime (${playtimeSummary.share}% · ${formatPlaytime(playtimeSummary.playtimeMinutes)})`
            : `Playtime attributed by genre across your Steam ${collectionNoun}`
        }
        note={
          mode === "tags"
            ? "Playtime counts toward each game's top 3 community tags."
            : "A game's playtime counts toward each of its genres."
        }
        data={chartData}
        dataKey="playtimeMinutes"
        formatValue={formatPlaytime}
        describeValue={formatPlaytime}
        selectedGenre={selectedGenre}
        onGenreSelect={onGenreSelect}
        emptyDescription={`No playtime recorded in ${collectionNoun} yet`}
      />
    </div>
  )
}
