import {
  hasMeaningfulAntiCheatData,
  isAntiCheatChecked,
  isAntiCheatEnriched,
  isAntiCheatTableRow,
} from "@/lib/anticheat/stats"
import {
  ANTICHEAT_SOFTWARE_FILTER_DENUVO_OPTIONS,
  DENUVO_ANTI_CHEAT_NAME,
  DENUVO_ANTI_TAMPER_SOFTWARE_LABEL,
  hasDenuvoAntiCheatInNames,
} from "@/lib/anticheat/denuvo"
import type { DashboardGame } from "@/types/dashboard"

const POSSIBLE_DENUVO_LABEL = "Possible Denuvo"

export type HasAntiCheatFilter = "all" | "yes" | "no"
export type KernelFilter = "all" | "yes" | "no" | "unknown"

export type AntiCheatTableFilterInput = {
  search: string
  linuxStatus: string
  hasAntiCheat: HasAntiCheatFilter
  software: string[]
  kernelFilter: KernelFilter
  playedOnly: boolean
}

export type AntiCheatTablePool = "checked" | "meaningful" | "table"

export const getDisplayAntiCheatSoftwareNames = (
  game: DashboardGame
): string[] => {
  const names = [...(game.antiCheat?.anticheatNames ?? [])]
  const seen = new Set(names.map((name) => name.toLowerCase().trim()))

  if (
    game.antiCheat?.denuvoDisplay?.kind === "detected" &&
    !seen.has(DENUVO_ANTI_TAMPER_SOFTWARE_LABEL.toLowerCase())
  ) {
    names.push(DENUVO_ANTI_TAMPER_SOFTWARE_LABEL)
  }

  if (
    game.antiCheat?.denuvoDisplay?.kind === "possible" &&
    !seen.has(POSSIBLE_DENUVO_LABEL.toLowerCase())
  ) {
    names.push(POSSIBLE_DENUVO_LABEL)
  }

  if (
    game.antiCheat?.denuvoAntiCheat === true &&
    !hasDenuvoAntiCheatInNames(names)
  ) {
    names.push(DENUVO_ANTI_CHEAT_NAME)
  }

  return names
}

/**
 * Names for the table's software cell. A detected or possible Denuvo Anti-Tamper
 * is already stated by the Denuvo column next to it, so it is left out here.
 */
export const getAntiCheatSoftwareCellNames = (game: DashboardGame): string[] => {
  const names = getDisplayAntiCheatSoftwareNames(game)
  const kind = game.antiCheat?.denuvoDisplay?.kind
  if (kind !== "detected" && kind !== "possible") return names
  const inDenuvoColumn = [
    DENUVO_ANTI_TAMPER_SOFTWARE_LABEL.toLowerCase(),
    POSSIBLE_DENUVO_LABEL.toLowerCase(),
  ]
  return names.filter(
    (name) => !inDenuvoColumn.includes(name.toLowerCase().trim())
  )
}

export const buildAntiCheatSoftwareFilterOptions = (
  games: DashboardGame[]
): { value: string; label: string }[] => {
  const names = new Set<string>(ANTICHEAT_SOFTWARE_FILTER_DENUVO_OPTIONS)

  for (const game of games) {
    for (const name of getDisplayAntiCheatSoftwareNames(game)) {
      const trimmed = name.trim()
      if (trimmed) names.add(trimmed)
    }
  }

  const sorted = [...names].sort((a, b) => a.localeCompare(b))
  return [
    { value: "all", label: "All software" },
    ...sorted.map((name) => ({ value: name, label: name })),
  ]
}

const matchesHasAntiCheatFilter = (
  game: DashboardGame,
  filter: HasAntiCheatFilter
): boolean => {
  if (filter === "all") return true
  const hasSoftware = getDisplayAntiCheatSoftwareNames(game).length > 0
  return filter === "yes" ? hasSoftware : !hasSoftware
}

const matchesSingleSoftware = (
  game: DashboardGame,
  software: string
): boolean => {
  if (software === DENUVO_ANTI_TAMPER_SOFTWARE_LABEL) {
    return game.antiCheat?.denuvoDisplay?.kind === "detected"
  }

  if (software === POSSIBLE_DENUVO_LABEL) {
    return game.antiCheat?.denuvoDisplay?.kind === "possible"
  }

  if (software === DENUVO_ANTI_CHEAT_NAME) {
    return game.antiCheat?.denuvoAntiCheat === true
  }

  return getDisplayAntiCheatSoftwareNames(game).some(
    (name) => name.toLowerCase() === software.toLowerCase()
  )
}

const matchesSoftwareFilter = (
  game: DashboardGame,
  selected: string[]
): boolean => {
  if (selected.length === 0) return true
  return selected.some((name) => matchesSingleSoftware(game, name))
}

const matchesTriStateFilter = (
  value: boolean | undefined,
  filter: KernelFilter,
  enriched: boolean
): boolean => {
  if (filter === "all") return true
  if (!enriched) return false
  if (value === true) return filter === "yes"
  if (value === false) return filter === "no"
  return filter === "unknown"
}

const matchesKernelFilter = (
  game: DashboardGame,
  filter: KernelFilter
): boolean =>
  matchesTriStateFilter(
    game.antiCheat?.kernelLevel,
    filter,
    isAntiCheatEnriched(game)
  )

const poolFilter = (pool: AntiCheatTablePool) => {
  if (pool === "checked") return isAntiCheatChecked
  if (pool === "table") return isAntiCheatTableRow
  return hasMeaningfulAntiCheatData
}

export const filterAntiCheatTableGames = (
  games: DashboardGame[],
  filters: AntiCheatTableFilterInput,
  options?: { pool?: AntiCheatTablePool }
): DashboardGame[] => {
  const searchLower = filters.search.toLowerCase()
  const inPool = poolFilter(options?.pool ?? "table")

  return games
    .filter(inPool)
    .filter((g) => g.name.toLowerCase().includes(searchLower))
    .filter((g) => matchesHasAntiCheatFilter(g, filters.hasAntiCheat))
    .filter((g) => matchesSoftwareFilter(g, filters.software))
    .filter((g) => matchesKernelFilter(g, filters.kernelFilter))
    .filter(
      (g) =>
        filters.linuxStatus === "all" ||
        g.antiCheat?.status === filters.linuxStatus
    )
    .filter((g) => !filters.playedOnly || g.playtimeForeverMinutes > 0)
}
