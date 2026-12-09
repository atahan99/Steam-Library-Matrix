import {
  macRatingDisplay,
  type MacRating,
  type MacRatingTone,
} from "@/lib/mac/macos-compat-rating"
import { cn } from "@/lib/utils"

const TONE_CLASS: Record<MacRatingTone, string> = {
  good: "border-status-ok/30 bg-status-ok/10 text-status-ok",
  ok: "border-status-info/30 bg-status-info/10 text-status-info",
  warn: "border-status-warn/30 bg-status-warn/10 text-status-warn",
  bad: "border-status-bad/30 bg-status-bad/10 text-status-bad",
  muted: "border-border bg-muted/40 text-muted-foreground",
}

/**
 * Badge for an AppleGamingWiki compatibility rating. Renders an em dash for
 * untested ("unknown") ratings unless `showUnknown` is set.
 */
export const MacCompatBadge = ({
  rating,
  showUnknown = false,
  className,
}: {
  rating: MacRating
  showUnknown?: boolean
  className?: string
}) => {
  if (rating === "unknown" && !showUnknown) {
    return <span className="text-muted-foreground">—</span>
  }
  const { label, tone } = macRatingDisplay(rating)
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        TONE_CLASS[tone],
        className
      )}
    >
      {label}
    </span>
  )
}
