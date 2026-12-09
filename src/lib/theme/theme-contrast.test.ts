import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// WCAG relative luminance of an oklch() colour, clipped to sRGB like the browser paints it.
const luminance = (oklch: string): number => {
  const match = /oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/.exec(oklch)
  if (!match) throw new Error(`Not an oklch colour: ${oklch}`)
  const [L, C, h] = match.slice(1).map(Number)
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const clip = (x: number) => Math.min(1, Math.max(0, x))
  const r = clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  const g = clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  const bl = clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl
}

const contrast = (x: string, y: string): number => {
  const [dark, light] = [luminance(x), luminance(y)].sort((p, q) => p - q)
  return (light + 0.05) / (dark + 0.05)
}

// globals.css is imported after the generated file and overrides Cyberpunk's tokens.
const css = ["src/styles/themes.generated.css", "src/app/globals.css"]
  .map((file) => readFileSync(path.join(process.cwd(), file), "utf8"))
  .join("\n")
const byId = new Map<string, Record<string, string>>()
for (const [, id, body] of css.matchAll(/data-theme="([^"]+)"\] \{([^}]*)\}/g)) {
  const vars = byId.get(id) ?? {}
  for (const [, key, value] of body.matchAll(/--([\w-]+): (oklch\([^)]*\));/g)) {
    vars[key] = value
  }
  byId.set(id, vars)
}
const themes = [...byId].map(([id, vars]) => ({ id, vars }))

// Primary is both a filled button (primary-foreground on primary) and link/accent text on the page.
const PAIRS = [
  ["primary-foreground", "primary"],
  ["primary", "background"],
] as const

describe("theme contrast (WCAG AA text, 4.5:1)", () => {
  it("parses every theme", () => {
    expect(themes.length).toBeGreaterThanOrEqual(9)
  })

  for (const { id, vars } of themes) {
    for (const [fg, bg] of PAIRS) {
      it(`${id}: --${fg} on --${bg}`, () => {
        expect(contrast(vars[fg], vars[bg])).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})
