import { parseGenreLabels } from "@/lib/utils/genre-label"

const VISIBLE_GENRES = 2

type GenreListCellProps = {
  genres?: unknown[]
  /** Precomputed labels (e.g. community tags) instead of parsing store genres. */
  labels?: string[]
}

/** First genres on one line; the rest sit behind "+N" (hover title) and stay readable to screen readers. */
export const GenreListCell = ({ genres, labels: given }: GenreListCellProps) => {
  const labels = given ?? parseGenreLabels(genres)

  if (!labels.length) {
    return <span className="text-muted-foreground">—</span>
  }

  const rest = labels.slice(VISIBLE_GENRES)

  return (
    <span className="text-sm whitespace-nowrap">
      {labels.slice(0, VISIBLE_GENRES).join(", ")}
      {rest.length > 0 ? (
        <>
          <span className="sr-only">, {rest.join(", ")}</span>
          <span
            aria-hidden="true"
            title={rest.join(", ")}
            className="ml-1.5 cursor-default text-xs text-muted-foreground"
          >
            +{rest.length}
          </span>
        </>
      ) : null}
    </span>
  )
}
