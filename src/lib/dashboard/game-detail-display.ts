import { formatPlaytime } from "@/lib/utils/format-playtime"
import { parseGenreLabels } from "@/lib/utils/genre-label"
import type { DashboardGame } from "@/types/dashboard"

export const DETAIL_NA = "N/A"

export const formatHltbMinutes = (minutes?: number): string =>
  minutes && minutes > 0 ? formatPlaytime(minutes) : DETAIL_NA

export const getGenreLabelsForDetail = (genres?: unknown[]): string[] =>
  parseGenreLabels(genres).slice(0, 3)

export type VrDetailDisplay = "vr-only" | "vr-supported" | "no-vr"

export const getVrDetailDisplay = (
  steamDetails?: DashboardGame["steamDetails"]
): VrDetailDisplay => {
  if (steamDetails?.vrOnly === true) return "vr-only"
  if (steamDetails?.vrSupported === true) return "vr-supported"
  return "no-vr"
}

/** Plain words for the dialog's VR row; "No" is an answer, not an error. */
export const VR_DETAIL_LABELS: Record<VrDetailDisplay, string> = {
  "vr-only": "VR only",
  "vr-supported": "Yes",
  "no-vr": "No",
}

export const DETAIL_TAG_LIMIT = 8

/** The tags to show: the first few until the reader asks for all of them. */
export const visibleDetailTags = (tags: string[], showAll: boolean): string[] =>
  showAll ? tags : tags.slice(0, DETAIL_TAG_LIMIT)
