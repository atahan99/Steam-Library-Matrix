import { formatCount } from "@/lib/utils/format-playtime"
import { cn } from "@/lib/utils"

export type RankedBarRow<T extends string> = {
  value: T
  label: string
  count: number
  /** A CSS colour, normally a token such as `var(--awacy-supported)`. */
  fill: string
}

type RankedBarListProps<T extends string> = {
  rows: RankedBarRow<T>[]
  /** What the percentages are a share of. */
  total: number
  selected: T | "all"
  onSelect: (value: T | "all") => void
}

/** Bars with a count and share each. Clicking one selects it; clicking it again clears the selection. */
export const RankedBarList = <T extends string>({
  rows,
  total,
  selected,
  onSelect,
}: RankedBarListProps<T>) => {
  const maxCount = Math.max(1, ...rows.map((row) => row.count))

  return (
    <ul className="flex flex-col gap-1">
      {rows.map((row) => {
        const isPressed = selected === row.value
        const dimmed = selected !== "all" && !isPressed
        const share = total > 0 ? Math.round((row.count / total) * 100) : 0
        return (
          <li key={row.value}>
            <button
              type="button"
              aria-pressed={isPressed}
              onClick={() => onSelect(isPressed ? "all" : row.value)}
              className={cn(
                "grid w-full grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-opacity hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                isPressed && "bg-muted/60",
                dimmed && "opacity-45"
              )}
            >
              <span className="truncate">{row.label}</span>
              <span className="h-3 overflow-hidden rounded-sm bg-muted/60">
                <span
                  className="block h-full min-w-1 rounded-sm"
                  style={{
                    width: `${(row.count / maxCount) * 100}%`,
                    backgroundColor: row.fill,
                  }}
                />
              </span>
              <span className="w-24 text-right tabular-nums">
                {formatCount(row.count)}
                <span className="text-muted-foreground"> · {share}%</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
