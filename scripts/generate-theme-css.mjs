#!/usr/bin/env node
/**
 * Emits src/styles/themes.generated.css from the hand-authored house themes below
 * (LOCAL_THEMES) and from TweakCN theme JSON (THEMES, fetched).
 * Run: node scripts/generate-theme-css.mjs
 *
 * Emits color tokens only. Radius, fonts, shadows, and spacing stay in globals.css
 * (cyberpunk defaults) and are not taken from TweakCN exports.
 */

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, "../src/styles/themes.generated.css")

/**
 * House themes, authored here and never fetched. The accent is the indigo spine of the
 * logo (src/app/icon.svg, #a5b4fc); chart colours are the logo's other spines plus two
 * that stay apart from them. Text and surfaces are neutral, with a slight cool cast.
 */
const MATRIX_DARK = {
  background: "oklch(0.18 0.02 265)",
  foreground: "oklch(0.93 0.006 265)",
  card: "oklch(0.215 0.022 265)",
  "card-foreground": "oklch(0.93 0.006 265)",
  popover: "oklch(0.235 0.024 265)",
  "popover-foreground": "oklch(0.93 0.006 265)",
  primary: "oklch(0.7853 0.1041 274.71)",
  "primary-foreground": "oklch(0.2 0.04 275)",
  secondary: "oklch(0.27 0.024 265)",
  "secondary-foreground": "oklch(0.93 0.006 265)",
  muted: "oklch(0.25 0.022 265)",
  "muted-foreground": "oklch(0.72 0.015 265)",
  accent: "oklch(0.285 0.03 268)",
  "accent-foreground": "oklch(0.93 0.006 265)",
  destructive: "oklch(0.7 0.18 22)",
  "destructive-foreground": "oklch(0.18 0.02 265)",
  border: "oklch(0.29 0.022 265)",
  input: "oklch(0.32 0.024 265)",
  ring: "oklch(0.7853 0.1041 274.71)",
  "chart-1": "oklch(0.7853 0.1041 274.71)",
  "chart-2": "oklch(0.8276 0.1013 230.32)",
  "chart-3": "oklch(0.7477 0.207 322.16)",
  "chart-4": "oklch(0.8 0.12 165)",
  "chart-5": "oklch(0.82 0.13 80)",
  sidebar: "oklch(0.155 0.018 265)",
  "sidebar-foreground": "oklch(0.93 0.006 265)",
  "sidebar-primary": "oklch(0.7853 0.1041 274.71)",
  "sidebar-primary-foreground": "oklch(0.2 0.04 275)",
  "sidebar-accent": "oklch(0.24 0.024 265)",
  "sidebar-accent-foreground": "oklch(0.93 0.006 265)",
  "sidebar-border": "oklch(0.27 0.022 265)",
  "sidebar-ring": "oklch(0.7853 0.1041 274.71)",
}

const MATRIX_LIGHT = {
  background: "oklch(0.975 0.004 265)",
  foreground: "oklch(0.22 0.02 265)",
  card: "oklch(1 0 0)",
  "card-foreground": "oklch(0.22 0.02 265)",
  popover: "oklch(1 0 0)",
  "popover-foreground": "oklch(0.22 0.02 265)",
  primary: "oklch(0.5 0.19 275)",
  "primary-foreground": "oklch(0.985 0 0)",
  secondary: "oklch(0.945 0.008 265)",
  "secondary-foreground": "oklch(0.22 0.02 265)",
  muted: "oklch(0.955 0.006 265)",
  "muted-foreground": "oklch(0.46 0.02 265)",
  accent: "oklch(0.94 0.015 270)",
  "accent-foreground": "oklch(0.22 0.02 265)",
  destructive: "oklch(0.55 0.21 25)",
  "destructive-foreground": "oklch(0.985 0 0)",
  border: "oklch(0.9 0.008 265)",
  input: "oklch(0.87 0.01 265)",
  ring: "oklch(0.5 0.19 275)",
  "chart-1": "oklch(0.5 0.19 275)",
  "chart-2": "oklch(0.6 0.13 235)",
  "chart-3": "oklch(0.58 0.24 325)",
  "chart-4": "oklch(0.6 0.12 170)",
  "chart-5": "oklch(0.68 0.15 70)",
  sidebar: "oklch(0.955 0.006 265)",
  "sidebar-foreground": "oklch(0.22 0.02 265)",
  "sidebar-primary": "oklch(0.5 0.19 275)",
  "sidebar-primary-foreground": "oklch(0.985 0 0)",
  "sidebar-accent": "oklch(0.92 0.01 265)",
  "sidebar-accent-foreground": "oklch(0.22 0.02 265)",
  "sidebar-border": "oklch(0.9 0.008 265)",
  "sidebar-ring": "oklch(0.5 0.19 275)",
}

const LOCAL_THEMES = [
  { id: "matrix", label: "Matrix", vars: MATRIX_DARK },
  { id: "matrix-light", label: "Matrix Light", scheme: "light", vars: MATRIX_LIGHT },
]

/** Preset themes use slug; community themes use registryId (tweakcn.com/themes/{id}). */
const THEMES = [
  { id: "cyberpunk", slug: "cyberpunk", label: "Cyberpunk" },
  { id: "catppuccin", slug: "catppuccin", label: "Catppuccin" },
  { id: "soft-pop", slug: "soft-pop", label: "Soft Pop" },
  { id: "caffeine", slug: "caffeine", label: "Caffeine" },
  {
    id: "wild-party",
    registryId: "cmoj88c0h000404ld36zu87j8",
    label: "Wild Party",
  },
  {
    id: "apotheosis-mint-midnight",
    registryId: "cmoo1mm4i000004l2amov6o38",
    label: "Apotheosis",
  },
  { id: "jarvis", registryId: "cmp76ke73000904lb0ssz7wgu", label: "Jarvis" },
  {
    id: "terminal",
    registryId: "cmll14cgf000204ky5ms2fdgj",
    label: "Terminal",
  },
  {
    id: "son-of-anton",
    registryId: "cmoq7v9qq000004jvcxuwgamd",
    label: "Son of Anton",
  },
]

/**
 * Local fixes applied over the fetched tokens, so WCAG AA (4.5:1) holds for
 * primary-foreground on primary, primary as text on background, and muted text on
 * background, card and muted surfaces, and so muted text is dimmer than body text.
 * Checked by src/lib/theme/theme-contrast.test.ts.
 */
const OVERRIDES = {
  "wild-party": { primary: "oklch(0.6052 0.2788 321.6143)" },
  "apotheosis-mint-midnight": {
    primary: "oklch(0.6450 0.2937 285.3753)",
    "primary-foreground": "oklch(0.1448 0 0)",
    // Upstream muted text is as bright and saturated as the mint body text.
    "muted-foreground": "oklch(0.72 0.06 185)",
  },
  // Upstream muted text equals the foreground.
  jarvis: { "muted-foreground": "oklch(0.74 0.03 235)" },
  // Body text stays phosphor green; secondary text was 4.3:1 on muted surfaces.
  terminal: { "muted-foreground": "oklch(0.66 0.17 144)" },
  // Upstream moved to light-grey panels, green muted text and green card text.
  "son-of-anton": {
    muted: "oklch(0.2205 0.0116 285.4070)",
    "muted-foreground": "oklch(0.7049 0.0156 264.4681)",
    "card-foreground": "oklch(0.9084 0.0081 286.2374)",
  },
}

const SHADCN_KEYS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
]

const themeSourceUrl = (theme) => {
  if (theme.registryId) {
    return `https://tweakcn.com/themes/${theme.registryId}`
  }
  return `https://tweakcn.com/r/themes/${theme.slug}.json`
}

const fetchTheme = async (theme) => {
  const candidates = theme.registryId
    ? [`https://tweakcn.com/r/themes/${theme.registryId}`]
    : [
        `https://tweakcn.com/r/themes/${theme.slug}.json`,
        `https://tweakcn.com/r/themes/${theme.slug}`,
      ]

  let lastError
  for (const url of candidates) {
    const res = await fetch(url)
    if (!res.ok) {
      lastError = new Error(`${url}: HTTP ${res.status}`)
      continue
    }
    return res.json()
  }
  throw lastError ?? new Error("No fetch URL")
}

const emitVars = (vars, indent = "  ") => {
  const lines = []
  for (const key of SHADCN_KEYS) {
    if (vars[key]) lines.push(`${indent}--${key}: ${vars[key]};`)
  }
  return lines.join("\n")
}

const main = async () => {
  const blocks = [
    "/* Auto-generated by scripts/generate-theme-css.mjs — do not edit by hand */",
    "",
  ]
  const registry = []

  for (const theme of [...LOCAL_THEMES, ...THEMES]) {
    let data
    if (!theme.vars) {
      try {
        data = await fetchTheme(theme)
      } catch (e) {
        const ref = theme.registryId ?? theme.slug
        console.error(`Skip ${theme.id} (${ref}):`, e.message)
        continue
      }
    }

    const dark = theme.vars ?? {
      ...(data.cssVars?.dark ?? data.cssVars?.theme ?? {}),
      ...OVERRIDES[theme.id],
    }
    const primary = dark.primary ?? "oklch(0.72 0.2 280)"
    const accent = dark.accent ?? primary
    // A light theme drops the `dark` class (see applyThemeToDocument).
    const root = theme.scheme === "light" ? "html" : "html.dark"

    blocks.push(
      `/* ${theme.label} — ${theme.vars ? "hand-authored in scripts/generate-theme-css.mjs" : themeSourceUrl(theme)} */`
    )
    // The second selector scopes the tokens to a swatch in the theme picker.
    blocks.push(
      `${root}[data-theme="${theme.id}"],`,
      `[data-theme-preview="${theme.id}"] {`
    )
    blocks.push(emitVars(dark))
    blocks.push(
      `  --neon-glow: color-mix(in oklch, ${primary} 35%, transparent);`,
      `  --neon-glow-accent: color-mix(in oklch, ${accent} 28%, transparent);`,
      "}",
      ""
    )

    registry.push({
      id: theme.id,
      label: theme.label,
      ...(theme.slug ? { slug: theme.slug } : {}),
      ...(theme.registryId ? { registryId: theme.registryId } : {}),
      ...(theme.scheme ? { scheme: theme.scheme } : {}),
      primary: dark.primary,
      accent: dark.accent,
    })
    const ref = theme.registryId ?? theme.slug ?? "local"
    console.log(`OK ${theme.id} <- ${ref} (${data?.name ?? theme.label})`)
  }

  mkdirSync(dirname(OUT), { recursive: true })
  mkdirSync(join(__dirname, "../src/lib/theme"), { recursive: true })
  writeFileSync(OUT, blocks.join("\n"))
  writeFileSync(
    join(__dirname, "../src/lib/theme/theme-registry.json"),
    JSON.stringify(registry, null, 2)
  )
  console.log(`Wrote ${OUT}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
