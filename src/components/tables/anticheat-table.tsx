"use client"

import { useMemo } from "react"
import { formatDateDisplay } from "@/lib/utils/format-datetime"
import { TriangleAlertIcon } from "lucide-react"
import { useGameDetail } from "@/components/dashboard/dashboard-context"
import { useDashboardTableParams } from "@/hooks/use-dashboard-table-params"
import {
  parseBaseTableUrlFields,
  parseCommaList,
  serializeBaseTableUrlFields,
  serializeCommaList,
  type BaseTableUrlFields,
} from "@/lib/dashboard/table-url-params"
import { formatCount, formatPlaytime } from "@/lib/utils/format-playtime"
import { useTableGames } from "@/hooks/use-table-games"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { AntiCheatStatusBadge } from "@/components/badges/anticheat-status-badge"
import { PlaytimeBadge } from "@/components/badges/playtime-badge"
import { FilterSelectField } from "@/components/tables/filter-select-field"
import { GameCell } from "@/components/tables/game-cell"
import {
  TABLE_GAME_COLUMN_CELL_CLASS,
  TABLE_GAME_COLUMN_HEAD_CLASS,
} from "@/components/tables/table-game-column"
import { SourceLink } from "@/components/tables/source-link"
import { TableEmptyRow } from "@/components/tables/table-empty-row"
import {
  createTableSearchHandlers,
  TableFilterToolbar,
  TableSearchExportBar,
} from "@/components/tables/table-filter-toolbar"
import { SortableHead } from "@/components/tables/sortable-head"
import {
  awacyStatusSortIndex,
  isAntiCheatEnriched,
  isAntiCheatTableRow,
  isLowConfidenceAntiCheatMatch,
} from "@/lib/anticheat/stats"
import { AwacyStatusBars } from "@/components/dashboard/anticheat-summary"
import { resolveAwacyBadgeKey } from "@/lib/dashboard/anticheat-status-colors"
import { DenuvoStatusBadge } from "@/components/dashboard/denuvo-status-badge"
import { DENUVO_CURATOR_SOURCE_URL } from "@/lib/anticheat/denuvo"
import { shouldShowDenuvoCuratorLink } from "@/lib/steam/denuvo/resolve-denuvo-display-state"
import { AntiCheatSoftwareMultiSelect } from "@/components/tables/anticheat-software-multi-select"
import {
  buildAntiCheatSoftwareFilterOptions,
  filterAntiCheatTableGames,
  getAntiCheatSoftwareCellNames,
  getDisplayAntiCheatSoftwareNames,
} from "@/lib/utils/anticheat-table-filter"
import {
  applySortDirection,
  compareNumbers,
  compareStrings,
  compareWithTiebreaker,
  toggleSort,
  type SortDirection,
} from "@/lib/utils/table-sort"
import type { DashboardGame } from "@/types/dashboard"
import {
  getSafeTablePage,
  TablePaginationFooter,
} from "@/components/tables/table-pagination-footer"

type SortKey = "name" | "status" | "playtime"

type AntiCheatUrlState = {
  linux: string
  software: string[]
  sort: SortKey
  played: boolean
} & BaseTableUrlFields

const isAntiCheatSortKey = (value: string | null): value is SortKey =>
  value === "name" || value === "status" || value === "playtime"

const parseAntiCheatUrl = (params: URLSearchParams): AntiCheatUrlState => {
  const base = parseBaseTableUrlFields(params)
  const sortParam = params.get("sort")
  return {
    ...base,
    linux: params.get("linux") ?? "all",
    software: parseCommaList(params.get("software")),
    sort: isAntiCheatSortKey(sortParam) ? sortParam : "name",
    played: params.get("played") === "1",
  }
}

const serializeAntiCheatUrl = (state: AntiCheatUrlState) => ({
  ...serializeBaseTableUrlFields(state, state.sort),
  linux: state.linux !== "all" ? state.linux : undefined,
  software: serializeCommaList(state.software),
  played: state.played ? "1" : undefined,
})

import { AWACY_STATUS_FILTER_OPTIONS } from "@/lib/anticheat/awacy-status-options"

const compareGames = (
  a: DashboardGame,
  b: DashboardGame,
  sort: SortKey,
  direction: SortDirection
): number => {
  switch (sort) {
    case "name":
      return compareStrings(a.name, b.name, direction)
    case "status": {
      const diff = applySortDirection(
        awacyStatusSortIndex(a.antiCheat?.status) -
          awacyStatusSortIndex(b.antiCheat?.status),
        direction
      )
      return compareWithTiebreaker(diff, direction, () =>
        compareStrings(a.name, b.name, "asc")
      )
    }
    case "playtime": {
      const primary = compareNumbers(
        a.playtimeForeverMinutes,
        b.playtimeForeverMinutes,
        direction
      )
      return compareWithTiebreaker(primary, direction, () =>
        compareStrings(a.name, b.name, "asc")
      )
    }
    default:
      return 0
  }
}

const formatKernelLevel = (game: DashboardGame, levvvelEnabled: boolean): string => {
  if (game.antiCheat?.kernelLevel === true) return "Yes"
  // Without the Levvvel list nothing says a game is free of kernel anti-cheat.
  if (!levvvelEnabled) return "Not checked"
  if (game.antiCheat?.kernelLevel === false) return "No"
  return "Unknown"
}

/** A cell with nothing to report: a quiet dash instead of a pill, the reason kept for hover and screen readers. */
const NoData = ({ reason }: { reason: string }) => (
  <span className="text-muted-foreground" title={reason}>
    <span aria-hidden="true">—</span>
    <span className="sr-only">{reason}</span>
  </span>
)

export const AntiCheatTable = ({ levvvelEnabled }: { levvvelEnabled: boolean }) => {
  const games = useTableGames()
  const { openGameDetail } = useGameDetail()
  const [url, setUrl] = useDashboardTableParams(
    parseAntiCheatUrl,
    serializeAntiCheatUrl
  )
  const {
    q: search,
    game,
    linux: linuxStatus,
    software,
    sort,
    dir: sortDirection,
    played: playedOnly,
    page,
    size: pageSize,
  } = url

  const antiCheatGames = useMemo(
    () => games.filter(isAntiCheatTableRow),
    [games]
  )

  const softwareFilterOptions = useMemo(
    () => buildAntiCheatSoftwareFilterOptions(antiCheatGames),
    [antiCheatGames]
  )

  const filtered = useMemo(() => {
    return filterAntiCheatTableGames(
      antiCheatGames,
      {
        search,
        linuxStatus,
        hasAntiCheat: "all",
        software,
        kernelFilter: "all",
        playedOnly,
      },
      { pool: "table" }
    ).sort((a, b) => compareGames(a, b, sort, sortDirection))
  }, [
    antiCheatGames,
    search,
    linuxStatus,
    software,
    sort,
    sortDirection,
    playedOnly,
  ])

  const safePage = getSafeTablePage(page, filtered.length, pageSize)
  const paged = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  )

  const exportRows = useMemo(
    () =>
      filtered.map((g) => [
        g.name,
        formatPlaytime(g.playtimeForeverMinutes),
        getDisplayAntiCheatSoftwareNames(g).join("; "),
        g.antiCheat?.status ?? "",
        formatKernelLevel(g, levvvelEnabled),
        g.antiCheat?.nativeLinux === true ? "Yes" : "No",
      ]),
    [filtered, levvvelEnabled]
  )

  const hasFilters =
    search !== "" || linuxStatus !== "all" || software.length > 0 || playedOnly
  const clearFilters = () =>
    setUrl({ q: "", game: undefined, linux: "all", software: [], played: false, page: 1 })

  const sortProps = {
    active: sort,
    direction: sortDirection,
    onSort: (key: SortKey) => setUrl(toggleSort(sort, sortDirection, key)),
  }

  return (
    <div className="flex flex-col gap-4">
      <AwacyStatusBars
        games={games}
        selected={linuxStatus}
        onSelect={(status) => setUrl({ linux: status, page: 1 })}
      />

      <TableFilterToolbar
        searchRow={
          <TableSearchExportBar
            search={search}
            pinnedGameAppid={game}
            ariaLabel="Search anti-cheat games"
            exportFilename="anticheat-export.csv"
            exportHeaders={[
              "Name",
              "Playtime",
              "Anti-cheat software",
              "Linux status",
              "Kernel",
              "Native Linux",
            ]}
            exportRows={exportRows}
            {...createTableSearchHandlers(setUrl)}
          />
        }
        filterRow={
          <div className="flex flex-wrap items-start gap-3">
            <AntiCheatSoftwareMultiSelect
              options={softwareFilterOptions}
              selected={software}
              onSelectedChange={(next) => setUrl({ software: next, page: 1 })}
            />
            <FilterSelectField
              id="anticheat-linux-filter"
              title="Linux anti-cheat status"
              value={linuxStatus}
              onValueChange={(v) => setUrl({ linux: v ?? "all", page: 1 })}
              options={[...AWACY_STATUS_FILTER_OPTIONS]}
              className="min-w-[11rem]"
            />
          </div>
        }
      />

      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <Switch
            id="p"
            checked={playedOnly}
            onCheckedChange={(checked) => setUrl({ played: checked, page: 1 })}
          />
          <Label htmlFor="p">Played only</Label>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Showing {formatCount(filtered.length)} anti-cheat game
        {filtered.length === 1 ? "" : "s"}
        {antiCheatGames.length !== filtered.length
          ? ` (${formatCount(antiCheatGames.length)} with anti-cheat data in library)`
          : antiCheatGames.length > 0
            ? ` of ${formatCount(games.length)} in collection`
            : null}
      </p>

      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead label="Game" sortKey="name" className={TABLE_GAME_COLUMN_HEAD_CLASS} {...sortProps} />
              <SortableHead label="Playtime" sortKey="playtime" align="right" {...sortProps} />
              {/* Short labels keep the header to one line; the full name stays as tooltip and accessible name. */}
              <TableHead title="Anti-cheat software" aria-label="Anti-cheat software">Anti-cheat</TableHead>
              <TableHead title="Denuvo / DRM" aria-label="Denuvo / DRM">Denuvo</TableHead>
              <SortableHead label="Linux status" title="Linux anti-cheat status" sortKey="status" {...sortProps} />
              <TableHead title="Kernel anti-cheat" aria-label="Kernel anti-cheat">Kernel</TableHead>
              <TableHead title="Native Linux" aria-label="Native Linux">Native</TableHead>
              <TableHead title="Last updated" aria-label="Last updated">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.length === 0 ? (
              <TableEmptyRow
                colSpan={8}
                onClearFilters={hasFilters ? clearFilters : undefined}
              >
                {antiCheatGames.length === 0
                  ? "No games checked yet. Sync catalogs, then run Anti-cheat refresh on Data Status."
                  : "No games match the current filters"}
              </TableEmptyRow>
            ) : (
              paged.map((g) => {
                const enriched = isAntiCheatEnriched(g)
                const kernelLabel = formatKernelLevel(g, levvvelEnabled)
                const softwareNames = getAntiCheatSoftwareCellNames(g)
                const denuvoKind = g.antiCheat?.denuvoDisplay?.kind
                const awacyKey = resolveAwacyBadgeKey(g.antiCheat?.status, enriched)
                const lowConfidence = isLowConfidenceAntiCheatMatch(
                  g.antiCheat?.matchConfidence
                )

                const showDenuvoLink = shouldShowDenuvoCuratorLink({
                  denuvoAntiTamper: g.antiCheat?.denuvoAntiTamper,
                  denuvoConfidence: g.antiCheat?.denuvoConfidence,
                  denuvoSource: g.antiCheat?.denuvoSource,
                })
                const hasSourceLinks =
                  Boolean(g.antiCheat?.sourceUrl) ||
                  Boolean(g.antiCheat?.levvvelSourceUrl) ||
                  showDenuvoLink

                return (
                  <TableRow key={g.appid}>
                    <TableCell className={`align-top ${TABLE_GAME_COLUMN_CELL_CLASS}`}>
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-1.5">
                            <GameCell
                              appid={g.appid}
                              name={g.name}
                              iconUrl={g.iconUrl}
                              storeUrl={g.storeUrl}
                              className="min-w-0 flex-1"
                              onOpenDetail={openGameDetail}
                            />
                            {lowConfidence ? (
                              <span
                                className="shrink-0 text-status-warn"
                                title={`Low-confidence match: ${g.antiCheat?.matchedName ?? "unknown"}`}
                                aria-label={`Low-confidence anti-cheat match: ${g.antiCheat?.matchedName ?? "unknown"}`}
                              >
                                <TriangleAlertIcon className="size-4" />
                              </span>
                            ) : null}
                          </div>
                        </div>
                        {hasSourceLinks ? (
                          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                            {g.antiCheat?.sourceUrl ? (
                              <SourceLink
                                href={g.antiCheat.sourceUrl}
                                label="Linux anti-cheat source on Are We Anti-Cheat Yet"
                                source="awacy"
                                size="md"
                              />
                            ) : null}
                            {g.antiCheat?.levvvelSourceUrl ? (
                              <SourceLink
                                href={g.antiCheat.levvvelSourceUrl}
                                label="Kernel anti-cheat source on Levvvel"
                                source="levvvel"
                                size="md"
                              />
                            ) : null}
                            {showDenuvoLink ? (
                              <SourceLink
                                href={DENUVO_CURATOR_SOURCE_URL}
                                label="Denuvo Anti-Tamper source on Steam curator"
                                source="steam"
                                size="md"
                              />
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right align-top">
                      <PlaytimeBadge minutes={g.playtimeForeverMinutes} />
                    </TableCell>
                    <TableCell className="whitespace-normal align-top">
                      {softwareNames.length === 0 ? (
                        <NoData reason="None listed" />
                      ) : softwareNames.length === 1 ? (
                        softwareNames[0]
                      ) : (
                        <ul className="flex flex-col gap-0.5">
                          {softwareNames.map((name) => (
                            <li key={name}>{name}</li>
                          ))}
                        </ul>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal align-top">
                      {denuvoKind === undefined || denuvoKind === "unknown" ? (
                        <NoData reason="DRM status unknown" />
                      ) : (
                        <DenuvoStatusBadge antiCheat={g.antiCheat} />
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      {awacyKey === "Unknown" || awacyKey === "Not checked" ? (
                        <NoData reason={awacyKey} />
                      ) : (
                        <AntiCheatStatusBadge
                          status={g.antiCheat?.status}
                          enriched={enriched}
                        />
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      {kernelLabel === "Not checked" || kernelLabel === "Unknown" ? (
                        <NoData reason={kernelLabel} />
                      ) : (
                        kernelLabel
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      {g.antiCheat?.nativeLinux === true ? (
                        <Badge variant="secondary">Native</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top text-xs text-muted-foreground">
                      {g.antiCheat?.awacyDateChanged
                        ? formatDateDisplay(g.antiCheat.awacyDateChanged)
                        : g.antiCheat?.lastCheckedAt
                          ? formatDateDisplay(g.antiCheat.lastCheckedAt)
                          : "—"}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <TablePaginationFooter
        idPrefix="anticheat"
        filteredCount={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={(nextPage) => setUrl({ page: nextPage })}
        onPageSizeChange={(size) => setUrl({ size, page: 1 })}
      />
    </div>
  )
}
