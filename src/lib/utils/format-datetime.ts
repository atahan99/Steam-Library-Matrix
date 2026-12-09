const DISPLAY_LOCALE = "en-US"

const DISPLAY_OPTIONS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "UTC",
}

/** Stable server/client datetime text (fixed locale + UTC timezone). */
export const formatDateTimeDisplay = (iso: string | Date): string => {
  const date = typeof iso === "string" ? new Date(iso) : iso
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString(DISPLAY_LOCALE, DISPLAY_OPTIONS)
}

/** Date-only variant of formatDateTimeDisplay; same server/client-stable rules. */
export const formatDateDisplay = (iso: string | Date): string => {
  const date = typeof iso === "string" ? new Date(iso) : iso
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString(DISPLAY_LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
]

/**
 * "4 hours ago" for the last 30 days, the date beyond that. Depends on the current time,
 * so render it only after mount (the server's clock is not the reader's).
 */
export const formatRelativeTime = (iso: string | Date, now: Date = new Date()): string => {
  const date = typeof iso === "string" ? new Date(iso) : iso
  if (Number.isNaN(date.getTime())) return "—"
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000)
  // Clock skew can put a fresh sync slightly in the future.
  if (seconds < 60) return "just now"
  if (seconds >= 30 * 86_400) return formatDateDisplay(date)
  const [unit, size] = RELATIVE_UNITS.find(([, s]) => seconds >= s)!
  return new Intl.RelativeTimeFormat(DISPLAY_LOCALE).format(-Math.floor(seconds / size), unit)
}
