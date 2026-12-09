export type MacRating =
  | "perfect"
  | "runs"
  | "menu"
  | "unplayable"
  | "na"
  | "unknown"

const KNOWN_RATINGS: MacRating[] = [
  "perfect",
  "runs",
  "menu",
  "unplayable",
  "na",
  "unknown",
]

const PLAYABLE_RATINGS: MacRating[] = ["perfect", "runs", "menu"]

/** Map a raw AppleGamingWiki value (mixed case) to a known rating. */
export const normalizeMacRating = (raw: string | null | undefined): MacRating => {
  const value = (raw ?? "").trim().toLowerCase()
  return (KNOWN_RATINGS as string[]).includes(value)
    ? (value as MacRating)
    : "unknown"
}

/** The rating reflects an actual tested result (not N/A or untested). */
export const isRatingKnown = (rating: MacRating): boolean =>
  rating !== "na" && rating !== "unknown"

/** The game is at least menu-level playable via this method. */
export const isRatingPlayable = (rating: MacRating): boolean =>
  PLAYABLE_RATINGS.includes(rating)

/** A native Apple Silicon build exists (any tested native result). */
export const hasNativeAppleSilicon = (native: MacRating): boolean =>
  isRatingKnown(native)

export type MacRatingTone = "good" | "ok" | "warn" | "bad" | "muted"

export type MacRatingDisplay = {
  label: string
  tone: MacRatingTone
}

export const macRatingDisplay = (rating: MacRating): MacRatingDisplay => {
  switch (rating) {
    case "perfect":
      return { label: "Perfect", tone: "good" }
    case "runs":
      return { label: "Runs", tone: "ok" }
    case "menu":
      return { label: "Menu", tone: "warn" }
    case "unplayable":
      return { label: "Unplayable", tone: "bad" }
    case "na":
      return { label: "N/A", tone: "muted" }
    default:
      return { label: "Unknown", tone: "muted" }
  }
}
