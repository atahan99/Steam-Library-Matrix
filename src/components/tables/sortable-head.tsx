"use client"

import type { ReactNode } from "react"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"
import { TableHead } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import type { SortDirection } from "@/lib/utils/table-sort"

type SortableHeadProps<K extends string> = {
  label: ReactNode
  sortKey: K
  /** The column the table is currently sorted by. */
  active: K
  direction: SortDirection
  onSort: (key: K) => void
  align?: "left" | "right"
  /** Full column name when `label` is shortened; used as tooltip and accessible name. */
  title?: string
  className?: string
}

/** Column header that sorts on click and reports its state through `aria-sort`. */
export const SortableHead = <K extends string>({
  label,
  sortKey,
  active,
  direction,
  onSort,
  align = "left",
  title,
  className,
}: SortableHeadProps<K>) => {
  const isActive = active === sortKey
  const Icon = !isActive ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown

  return (
    <TableHead
      className={cn(align === "right" && "text-right", className)}
      aria-sort={
        isActive ? (direction === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        title={title}
        aria-label={title}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm text-left outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
          align === "right" && "flex-row-reverse text-right",
          isActive && "text-foreground"
        )}
      >
        {label}
        <Icon
          className={cn("size-3.5 shrink-0", !isActive && "opacity-40")}
          aria-hidden
        />
      </button>
    </TableHead>
  )
}
