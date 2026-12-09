"use client"

import { useMemo } from "react"
import { formatDateDisplay } from "@/lib/utils/format-datetime"
import { GameCell } from "@/components/tables/game-cell"
import {
  TABLE_GAME_COLUMN_CELL_CLASS,
  TABLE_GAME_COLUMN_HEAD_CLASS,
} from "@/components/tables/table-game-column"
import { FilterSelectField } from "@/components/tables/filter-select-field"
import { GenreMultiSelect } from "@/components/tables/genre-multi-select"
import { OsSupportMultiSelect } from "@/components/tables/os-support-multi-select"
import { TableExportMenu } from "@/components/tables/table-export-button"
import { TableFilterSpacer } from "@/components/tables/table-filter-field"
import { TableGameSearchInput } from "@/components/tables/table-game-search-input"
import { SortableHead } from "@/components/tables/sortable-head"
import { MobileFilters } from "@/components/tables/mobile-filters"
import { useGameDetail } from "@/components/dashboard/dashboard-context"
import { useDashboardTableParams } from "@/hooks/use-dashboard-table-params"
import { useTableGames } from "@/hooks/use-table-games"
import {
  parseBaseTableUrlFields,
  parseCommaList,
  parseLibraryPlayFilter,
  serializeBaseTableUrlFields,
  serializeCommaList,
  type BaseTableUrlFields,
  type LibraryPlayFilter,
} from "@/lib/dashboard/table-url-params"
import {
  CollectionToggle,
  WishlistEmptyHint,
} from "@/components/tables/collection-toggle"
import { PlaytimeBadge } from "@/components/badges/playtime-badge"
import { OsSupportIcons } from "@/components/tables/os-support-icons"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  collectLibraryGenreFilterOptions,
  gameMatchesGenreFilter,
} from "@/lib/utils/genre-label"
import {
  gameMatchesLibraryTypeFilter,
  parseLibraryTypeFilter,
  type LibraryTypeFilter,
} from "@/lib/utils/library-type-filter"
import { formatPlaytime } from "@/lib/utils/format-playtime"
import { steamReviewScore } from "@/lib/utils/steam-review-score"
import { ReviewScoreBadge } from "@/components/badges/review-score-badge"

const reviewPercent = (game: DashboardGame) =>
  steamReviewScore(game.steamspy?.positive, game.steamspy?.negative)?.percent
import {
  gameMatchesOsFilter,
  isLinuxSupported,
  isMacSupported,
  isWindowsSupported,
  type OsFilterPlatform,
} from "@/lib/utils/platform-support"
import {
  compareNumbers,
  compareStrings,
  toggleSort,
} from "@/lib/utils/table-sort"
import type { DashboardGame } from "@/types/dashboard"
import {
  getSafeTablePage,
  TablePaginationFooter,
} from "@/components/tables/table-pagination-footer"

type SortKey = "name" | "playtime" | "recent" | "reviews"

type LibraryUrlState = {
  play: LibraryPlayFilter
  type: LibraryTypeFilter
  genres: string[]
  os: OsFilterPlatform[]
  sort: SortKey
} & BaseTableUrlFields

const isSortKey = (value: string | null): value is SortKey =>
  value === "name" || value === "playtime" || value === "recent" || value === "reviews"

const isOsPlatform = (value: string): value is OsFilterPlatform =>
  value === "windows" || value === "linux" || value === "mac"

const parseLibraryUrl = (params: URLSearchParams): LibraryUrlState => {
  const base = parseBaseTableUrlFields(params)
  const sortParam = params.get("sort")
  return {
    ...base,
    sort: isSortKey(sortParam) ? sortParam : "name",
    play: parseLibraryPlayFilter(params.get("play")),
    type: parseLibraryTypeFilter(params.get("type")),
    genres: parseCommaList(params.get("genres")),
    os: parseCommaList(params.get("os")).filter(isOsPlatform),
  }
}

const serializeLibraryUrl = (state: LibraryUrlState) => ({
  ...serializeBaseTableUrlFields(state, state.sort),
  play: state.play !== "all" ? state.play : undefined,
  type: state.type !== "all" ? state.type : undefined,
  genres: serializeCommaList(state.genres),
  os: serializeCommaList(state.os),
})

const PLAY_FILTER_OPTIONS: { value: LibraryPlayFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "played", label: "Played" },
  { value: "never", label: "Never played" },
  { value: "recent", label: "Recently played" },
]

const LIBRARY_TYPE_OPTIONS: { value: LibraryTypeFilter; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "game", label: "Games" },
  { value: "dlc", label: "DLC" },
]

type LibraryTableProps = {
  gamesOverride?: DashboardGame[]
  hideCollectionToggle?: boolean
  emptyMessage?: string
  idPrefix?: string
}

export const LibraryTable = ({
  gamesOverride,
  hideCollectionToggle = false,
  emptyMessage = "No games match the current filters",
  idPrefix = "library",
}: LibraryTableProps = {}) => {
  const contextGames = useTableGames()
  const games = gamesOverride ?? contextGames
  const { openGameDetail } = useGameDetail()
  const [url, setUrl] = useDashboardTableParams(parseLibraryUrl, serializeLibraryUrl)
  const {
    q: search,
    game,
    sort: sortKey,
    dir: sortDirection,
    play,
    type: typeFilter,
    genres: selectedGenres,
    os: selectedOs,
    page,
    size: pageSize,
  } = url
  const playedOnly = play === "played"
  const neverPlayedOnly = play === "never"
  const recentOnly = play === "recent"

  const genreOptions = useMemo(
    () => collectLibraryGenreFilterOptions(games.map((game) => game.steamDetails)),
    [games]
  )

  const filteredGames = useMemo(() => {
    return games
      .filter((game) =>
        game.name.toLowerCase().includes(search.toLowerCase())
      )
      .filter((game) => {
        if (playedOnly) return game.playtimeForeverMinutes > 0
        if (neverPlayedOnly) return game.playtimeForeverMinutes === 0
        return true
      })
      .filter((game) => {
        if (!recentOnly) return true
        return game.playtime2WeeksMinutes > 0
      })
      .filter((game) =>
        gameMatchesGenreFilter(game.steamDetails, selectedGenres)
      )
      .filter((game) => gameMatchesOsFilter(game, selectedOs))
      .filter((game) => gameMatchesLibraryTypeFilter(game, typeFilter))
      .sort((a, b) => {
        if (sortKey === "name") {
          return compareStrings(a.name, b.name, sortDirection)
        }
        if (sortKey === "reviews") {
          // Games without a Steam review summary sort last in either direction.
          const pa = reviewPercent(a)
          const pb = reviewPercent(b)
          if (pa == null || pb == null) {
            return pa == null && pb == null ? compareStrings(a.name, b.name, "asc") : pa == null ? 1 : -1
          }
          const primary = compareNumbers(pa, pb, sortDirection)
          return primary !== 0 ? primary : compareStrings(a.name, b.name, "asc")
        }
        if (sortKey === "playtime") {
          const primary = compareNumbers(
            a.playtimeForeverMinutes,
            b.playtimeForeverMinutes,
            sortDirection
          )
          return primary !== 0
            ? primary
            : compareStrings(a.name, b.name, "asc")
        }
        const primary = compareNumbers(
          a.playtime2WeeksMinutes,
          b.playtime2WeeksMinutes,
          sortDirection
        )
        return primary !== 0
          ? primary
          : compareStrings(a.name, b.name, "asc")
      })
  }, [
    games,
    search,
    sortKey,
    sortDirection,
    playedOnly,
    neverPlayedOnly,
    recentOnly,
    selectedGenres,
    selectedOs,
    typeFilter,
  ])

  const safePage = getSafeTablePage(page, filteredGames.length, pageSize)
  const exportRows = useMemo(
    () =>
      filteredGames.map((game) => [
        game.name,
        game.appid,
        formatPlaytime(game.playtimeForeverMinutes),
        formatPlaytime(game.playtime2WeeksMinutes),
        isWindowsSupported(game) ? "Yes" : "No",
        isLinuxSupported(game) ? "Yes" : "No",
        isMacSupported(game) ? "Yes" : "No",
        steamReviewScore(game.steamspy?.positive, game.steamspy?.negative)?.label ?? "",
        game.lastSyncedAt ? formatDateDisplay(game.lastSyncedAt) : "",
      ]),
    [filteredGames]
  )
  const paged = filteredGames.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  )

  const sortProps = {
    active: sortKey,
    direction: sortDirection,
    onSort: (key: SortKey) => setUrl(toggleSort(sortKey, sortDirection, key)),
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-start gap-3">
            <TableFilterSpacer className="w-full max-w-sm">
              <TableGameSearchInput
                value={search}
                pinnedGameAppid={game}
                onChange={(next) =>
                  setUrl({ q: next, game: undefined, page: 1 })
                }
                onClearPinned={() => setUrl({ q: "", game: undefined, page: 1 })}
              />
            </TableFilterSpacer>
            <TableFilterSpacer>
              <TableExportMenu
                filename="library-export.csv"
                headers={[
                  "Name",
                  "AppID",
                  "Total playtime",
                  "Recent playtime",
                  "Windows",
                  "Linux",
                  "Mac",
                  "Reviews",
                  "Synced",
                ]}
                rows={exportRows}
              />
            </TableFilterSpacer>
          </div>
          <MobileFilters>
            <div className="flex flex-wrap items-start gap-3">
              <GenreMultiSelect
                options={genreOptions}
                selected={selectedGenres}
                onSelectedChange={(genres) => setUrl({ genres, page: 1 })}
              />
              <OsSupportMultiSelect
                selected={selectedOs}
                onSelectedChange={(platforms) => setUrl({ os: platforms, page: 1 })}
              />
              <FilterSelectField
                id={`${idPrefix}-type`}
                title="Type"
                value={typeFilter}
                options={LIBRARY_TYPE_OPTIONS}
                onValueChange={(next) =>
                  setUrl({
                    type: parseLibraryTypeFilter(next),
                    page: 1,
                  })
                }
              />
            </div>
          </MobileFilters>
        </div>
        {hideCollectionToggle ? null : <CollectionToggle />}
      </div>

      {hideCollectionToggle ? null : <WishlistEmptyHint />}

      <div
        role="group"
        aria-label="Play state"
        className="inline-flex w-full flex-wrap gap-1 self-start rounded-lg border border-border bg-muted/50 p-1 sm:w-auto"
      >
        {PLAY_FILTER_OPTIONS.map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={play === option.value ? "default" : "ghost"}
            aria-pressed={play === option.value}
            className="min-w-0 flex-1 sm:flex-none"
            onClick={() => setUrl({ play: option.value, page: 1 })}
          >
            {option.label}
          </Button>
        ))}
      </div>

      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead
                label="Game"
                sortKey="name"
                className={TABLE_GAME_COLUMN_HEAD_CLASS}
                {...sortProps}
              />
              <TableHead className="min-w-[4.5rem]">OS</TableHead>
              <SortableHead
                label="Total playtime"
                sortKey="playtime"
                align="right"
                {...sortProps}
              />
              <SortableHead
                label="Recent"
                sortKey="recent"
                align="right"
                {...sortProps}
              />
              <SortableHead label="Reviews" sortKey="reviews" {...sortProps} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              paged.map((game) => (
                <TableRow key={game.appid}>
                  <TableCell className={TABLE_GAME_COLUMN_CELL_CLASS}>
                    <GameCell
                      appid={game.appid}
                      name={game.name}
                      iconUrl={game.iconUrl}
                      storeUrl={game.storeUrl}
                      onOpenDetail={openGameDetail}
                    />
                  </TableCell>
                  <TableCell>
                    <OsSupportIcons game={game} />
                  </TableCell>
                  <TableCell className="text-right">
                    <PlaytimeBadge minutes={game.playtimeForeverMinutes} />
                  </TableCell>
                  <TableCell className="text-right whitespace-normal">
                    <PlaytimeBadge
                      minutes={game.playtime2WeeksMinutes}
                      releaseDate={game.steamDetails?.releaseDate}
                    />
                  </TableCell>
                  <TableCell className="text-sm">
                    <ReviewScoreBadge
                      positive={game.steamspy?.positive}
                      negative={game.steamspy?.negative}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <TablePaginationFooter
        idPrefix={idPrefix}
        filteredCount={filteredGames.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={(nextPage) => setUrl({ page: nextPage })}
        onPageSizeChange={(size) => setUrl({ size, page: 1 })}
      />
    </div>
  )
}
