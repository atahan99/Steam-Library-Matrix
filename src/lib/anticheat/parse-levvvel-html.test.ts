import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import {
  parseLevvvelHtml,
  splitAntiCheatNames,
} from "@/lib/anticheat/parse-levvvel-html"

const fixtureDir = dirname(fileURLToPath(import.meta.url))
const fixtureHtml = readFileSync(
  join(fixtureDir, "__fixtures__/levvvel-table-snippet.html"),
  "utf8"
)

describe("splitAntiCheatNames", () => {
  it("splits comma-separated values", () => {
    expect(splitAntiCheatNames("Easy Anti-Cheat, BattlEye")).toEqual([
      "Easy Anti-Cheat",
      "BattlEye",
    ])
  })

  it("splits slash-separated values", () => {
    expect(splitAntiCheatNames("Easy Anti-Cheat / BattlEye")).toEqual([
      "Easy Anti-Cheat",
      "BattlEye",
    ])
  })
})

describe("parseLevvvelHtml", () => {
  it("parses the redesigned kernel-table-grid layout", () => {
    const html = readFileSync(
      join(fixtureDir, "__fixtures__/levvvel-kernel-grid-snippet.html"),
      "utf8"
    )
    const rows = parseLevvvelHtml(html)
    expect(rows.map((r) => r.name)).toEqual([
      "2XKO",
      "3on3 FreeStyle",
      "3on3 FreeStyle: Rebound",
    ])
    expect(rows[0]?.antiCheats).toEqual(["Vanguard"])
    expect(rows[0]?.publisher).toBe("Riot Games")
  })

  it("parses known kernel anti-cheat rows", () => {
    const rows = parseLevvvelHtml(fixtureHtml)
    expect(rows).toHaveLength(4)

    const sevenDays = rows.find((r) => r.name === "7 Days to Die")
    expect(sevenDays?.antiCheats).toEqual(["Easy Anti-Cheat"])
    expect(sevenDays?.developer).toBe("The Fun Pimps")
    expect(sevenDays?.publisher).toBe("The Fun Pimps")

    const apex = rows.find((r) => r.name === "Apex Legends")
    expect(apex?.antiCheats).toEqual(["Easy Anti-Cheat"])
    expect(apex?.developer).toBe("Respawn Entertainment")
    expect(apex?.publisher).toBe("Electronic Arts")

    const ark = rows.find((r) => r.name === "ARK: Survival Evolved")
    expect(ark?.antiCheats).toEqual(["BattlEye"])

    const arma = rows.find((r) => r.name === "Arma 3")
    expect(arma?.antiCheats).toEqual(["BattlEye"])
    expect(arma?.developer).toBe("Bohemia Interactive")
  })
})
