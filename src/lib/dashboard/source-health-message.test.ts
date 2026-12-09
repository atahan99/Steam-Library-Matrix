import { describe, expect, it } from "vitest"
import { describeSourceHealthMessage } from "@/lib/dashboard/source-health-message"

describe("describeSourceHealthMessage", () => {
  it("turns a catalog sync log into a sentence", () => {
    expect(
      describeSourceHealthMessage(
        "awacy=1167 | levvvel=435 | levvvel_complete=true | denuvo_anti_tamper=389 | denuvo_anti_tamper_complete=true"
      )
    ).toBe("1,167 games in AWACY · 435 in Levvvel · 389 in the Denuvo list")
  })

  it("mentions incomplete lists and errors", () => {
    expect(
      describeSourceHealthMessage(
        "denuvo_anti_tamper=12 | denuvo_anti_tamper_complete=false | denuvo_anti_tamper_error=HTTP 429"
      )
    ).toBe(
      "12 games in the Denuvo list · Denuvo list incomplete · Denuvo list error: HTTP 429"
    )
  })

  it("drops zero failed and skipped counts from a profile link log", () => {
    expect(
      describeSourceHealthMessage("checked=1016 | updated=40 | failed=0 | skipped=0")
    ).toBe("1,016 checked · 40 updated")
  })

  it("leaves free text and unknown keys alone", () => {
    expect(describeSourceHealthMessage("Rate limited by Steam")).toBe(
      "Rate limited by Steam"
    )
    expect(describeSourceHealthMessage("awacy=3 | other=x")).toBe(
      "3 games in AWACY · other=x"
    )
  })
})
