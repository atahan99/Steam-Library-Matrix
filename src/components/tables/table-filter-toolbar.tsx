"use client"

import type { ReactNode } from "react"
import {
  CollectionToggle,
  WishlistEmptyHint,
} from "@/components/tables/collection-toggle"
import { MobileFilters } from "@/components/tables/mobile-filters"
import { TableFilterSpacer } from "@/components/tables/table-filter-field"
import { TableGameSearchInput } from "@/components/tables/table-game-search-input"
import { TableExportMenu } from "@/components/tables/table-export-button"
import type { ExportRow } from "@/lib/utils/export-table-csv"

type TableUrlSetter = (updates: Record<string, unknown>) => void

export const createTableSearchHandlers = (setUrl: TableUrlSetter) => ({
  onChange: (next: string) => setUrl({ q: next, game: undefined, page: 1 }),
  onClearPinned: () => setUrl({ q: "", game: undefined, page: 1 }),
})

type TableSearchExportBarProps = {
  search: string
  pinnedGameAppid?: number
  onChange: (next: string) => void
  onClearPinned: () => void
  placeholder?: string
  ariaLabel?: string
  searchId?: string
  exportFilename: string
  exportHeaders: string[]
  exportRows: ExportRow[]
}

export const TableSearchExportBar = ({
  search,
  pinnedGameAppid,
  onChange,
  onClearPinned,
  placeholder,
  ariaLabel,
  searchId,
  exportFilename,
  exportHeaders,
  exportRows,
}: TableSearchExportBarProps) => (
  <>
    <TableFilterSpacer className="w-full sm:max-w-sm">
      <TableGameSearchInput
        id={searchId}
        value={search}
        pinnedGameAppid={pinnedGameAppid}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={onChange}
        onClearPinned={onClearPinned}
      />
    </TableFilterSpacer>
    <TableFilterSpacer>
      <TableExportMenu
        filename={exportFilename}
        headers={exportHeaders}
        rows={exportRows}
      />
    </TableFilterSpacer>
  </>
)

type TableFilterToolbarProps = {
  searchRow: ReactNode
  filterRow?: ReactNode
  hideCollectionToggle?: boolean
}

export const TableFilterToolbar = ({
  searchRow,
  filterRow,
  hideCollectionToggle,
}: TableFilterToolbarProps) => (
  <>
    {/* One wrapping row: search takes the full width on phones, Export and Filters share the next line. */}
    <div className="flex flex-wrap items-end gap-3">
      {searchRow}
      {filterRow ? <MobileFilters>{filterRow}</MobileFilters> : null}
      {hideCollectionToggle ? null : <CollectionToggle className="ml-auto self-end" />}
    </div>
    {hideCollectionToggle ? null : <WishlistEmptyHint />}
  </>
)
