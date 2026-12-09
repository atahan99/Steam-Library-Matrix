import type { SortDirection } from "@/lib/utils/table-sort"
import { sanitizeSearchQuery } from "@/lib/utils/sanitize-text-input"
import {
  DEFAULT_TABLE_PAGE_SIZE,
  TABLE_PAGE_SIZE_OPTIONS,
  type TablePageSize,
} from "@/components/tables/table-pagination-footer"

export type BaseTableUrlFields = {
  q: string
  game?: number
  dir: SortDirection
  page: number
  size: TablePageSize
}

export const parseBaseTableUrlFields = (
  params: URLSearchParams
): BaseTableUrlFields => ({
  q: parseTableSearchQuery(params.get("q")),
  game: parsePinnedGameAppid(params),
  dir: parseSortDirection(params.get("dir")),
  page: parsePage(params.get("page")),
  size: parsePageSize(params.get("size")),
})

export const serializeBaseTableUrlFields = (
  state: BaseTableUrlFields,
  sort?: string,
  sortDefault = "name"
): Record<string, string | undefined> => ({
  q: state.q || undefined,
  game: serializePinnedGameAppid(state.game),
  sort: sort !== undefined && sort !== sortDefault ? sort : undefined,
  dir: state.dir !== "asc" ? state.dir : undefined,
  page: state.page > 1 ? String(state.page) : undefined,
  size: state.size !== DEFAULT_TABLE_PAGE_SIZE ? String(state.size) : undefined,
})

export const parseTableSearchQuery = (value: string | null): string =>
  sanitizeSearchQuery(value ?? "")

export const parseCommaList = (value: string | null): string[] => {
  if (!value?.trim()) return []
  return value.split(",").map((s) => s.trim()).filter(Boolean)
}

export const serializeCommaList = (values: string[]): string | undefined => {
  if (values.length === 0) return undefined
  return values.join(",")
}

export const parsePage = (
  value: string | null,
  fallback = 1
): number => {
  const n = Number(value)
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback
}

export const parsePageSize = (
  value: string | null,
  fallback: TablePageSize = DEFAULT_TABLE_PAGE_SIZE
): TablePageSize => {
  const n = Number(value) as TablePageSize
  return TABLE_PAGE_SIZE_OPTIONS.includes(n) ? n : fallback
}

export const parseSortDirection = (
  value: string | null,
  fallback: SortDirection = "asc"
): SortDirection => (value === "desc" ? "desc" : fallback)

export const setParam = (
  params: URLSearchParams,
  key: string,
  value: string | undefined
) => {
  if (value === undefined || value === "") {
    params.delete(key)
    return
  }
  params.set(key, value)
}

export const mergeSearchParams = (
  current: URLSearchParams,
  updates: Record<string, string | undefined>
): URLSearchParams => {
  const next = new URLSearchParams(current.toString())
  for (const [key, value] of Object.entries(updates)) {
    setParam(next, key, value)
  }
  return next
}

export type LibraryPlayFilter = "all" | "played" | "never" | "recent"

export const parseLibraryPlayFilter = (
  value: string | null
): LibraryPlayFilter => {
  if (value === "played" || value === "never" || value === "recent") return value
  return "all"
}

/** Pinned game filter from game detail popover (`?game=<appid>`). */
export const parsePinnedGameAppid = (
  params: URLSearchParams
): number | undefined => {
  const raw = params.get("game")
  if (!raw?.trim()) return undefined
  const n = Number.parseInt(raw, 10)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

export const serializePinnedGameAppid = (
  appid?: number
): string | undefined => {
  if (appid === undefined || !Number.isFinite(appid) || appid <= 0) {
    return undefined
  }
  return String(Math.floor(appid))
}
