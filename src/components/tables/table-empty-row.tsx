import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"

type TableEmptyRowProps = {
  colSpan: number
  children?: ReactNode
  /** Pass only while a search or filter is active; shows the "Clear filters" button. */
  onClearFilters?: () => void
}

export const TableEmptyRow = ({
  colSpan,
  children = "No games match the current filters",
  onClearFilters,
}: TableEmptyRowProps) => (
  <TableRow>
    <TableCell
      colSpan={colSpan}
      className="py-6 text-center whitespace-normal text-muted-foreground"
    >
      <p>{children}</p>
      {onClearFilters ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={onClearFilters}
        >
          Clear filters
        </Button>
      ) : null}
    </TableCell>
  </TableRow>
)
