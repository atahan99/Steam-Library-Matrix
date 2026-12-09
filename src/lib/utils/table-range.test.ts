import { describe, expect, it } from "vitest"
import { formatTableRange } from "@/components/tables/table-pagination-footer"

describe("formatTableRange", () => {
  it("groups thousands and pluralises", () => {
    expect(formatTableRange(1, 25, 1015)).toBe("1–25 of 1,015 games")
    expect(formatTableRange(1001, 1015, 1015)).toBe("1,001–1,015 of 1,015 games")
  })

  it("uses the singular for one game", () => {
    expect(formatTableRange(1, 1, 1)).toBe("1–1 of 1 game")
  })

  it("says so when there is nothing to page through", () => {
    expect(formatTableRange(0, 0, 0)).toBe("No games")
  })
})
