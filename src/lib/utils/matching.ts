import { normalizeGameTitle } from "@/lib/utils/normalize-game-name"

export const calculateMatchConfidence = (
  steamName: string,
  sourceName: string
): number => {
  const a = normalizeGameTitle(steamName)
  const b = normalizeGameTitle(sourceName)
  if (!a || !b) return 0
  // Spacing-insensitive, so "Spider-Man" still equals "Spiderman".
  if (a.replace(/ /g, "") === b.replace(/ /g, "")) return 1
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  // Whole words only ("EA Play" is not in "EA Playground"), and at least two of them:
  // one bare word ("Hogwarts" in "Hogwarts Legacy") is too ambiguous.
  if (short.includes(" ") && ` ${long} `.includes(` ${short} `)) return 0.85
  const aTokens = new Set(a.split(" "))
  const bTokens = new Set(b.split(" "))
  const intersection = [...aTokens].filter((t) => bTokens.has(t)).length
  const union = new Set([...aTokens, ...bTokens]).size
  return union === 0 ? 0 : intersection / union
}
