import { describe, expect, it } from "vitest"
import { formatRelativeTime } from "@/lib/utils/format-datetime"

describe("formatRelativeTime", () => {
  const now = new Date("2026-12-10T12:00:00Z")
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000)

  it("uses the largest whole unit", () => {
    expect(formatRelativeTime(ago(59), now)).toBe("just now")
    expect(formatRelativeTime(ago(60), now)).toBe("1 minute ago")
    expect(formatRelativeTime(ago(4 * 3600 + 1800), now)).toBe("4 hours ago")
    expect(formatRelativeTime(ago(3 * 86_400), now)).toBe("3 days ago")
  })

  it("accepts ISO strings and treats future times as just now", () => {
    expect(formatRelativeTime("2026-12-10T11:58:00Z", now)).toBe("2 minutes ago")
    expect(formatRelativeTime("2026-12-10T12:00:30Z", now)).toBe("just now")
  })

  it("falls back to the date after 30 days and a dash for bad input", () => {
    expect(formatRelativeTime("2026-10-01T08:00:00Z", now)).toBe("Oct 1, 2026")
    expect(formatRelativeTime("nope", now)).toBe("—")
  })
})
