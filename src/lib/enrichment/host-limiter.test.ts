import { describe, expect, it } from "vitest"
import { withHostLimit } from "@/lib/enrichment/host-limiter"

describe("withHostLimit", () => {
  it("caps in-flight calls per host and frees the slot when a call throws", async () => {
    let inFlight = 0
    let maxInFlight = 0
    const call = (fail: boolean) =>
      withHostLimit("example.test", 2, async () => {
        inFlight += 1
        maxInFlight = Math.max(maxInFlight, inFlight)
        await new Promise((resolve) => setTimeout(resolve, 5))
        inFlight -= 1
        if (fail) throw new Error("boom")
        return "ok"
      })

    const results = await Promise.allSettled([
      call(true),
      call(false),
      call(false),
      call(false),
      call(false),
    ])

    expect(maxInFlight).toBe(2)
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(4)
  })
})
