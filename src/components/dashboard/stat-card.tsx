import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCount } from "@/lib/utils/format-playtime"

type StatCardProps = {
  title: string
  /** Numbers are grouped ("1,015"); pass a string or node for anything else. */
  value: React.ReactNode
  description?: React.ReactNode
}

// self-start: a tile is as tall as its own content, not as the tallest tile in its row.
export const StatCard = ({ title, value, description }: StatCardProps) => (
  <Card size="sm" className="gap-1 self-start">
    <CardHeader>
      <CardTitle className="text-sm font-medium text-muted-foreground">
        {title}
      </CardTitle>
    </CardHeader>
    <CardContent className="min-w-0">
      <div className="text-2xl leading-tight font-semibold tabular-nums">
        {typeof value === "number" ? formatCount(value) : value}
      </div>
      {description ? (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      ) : null}
    </CardContent>
  </Card>
)
