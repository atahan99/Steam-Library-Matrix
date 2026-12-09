/**
 * Refresh logs store their result as "key=value | key=value". This turns the known keys
 * into a sentence for the Data Status page; text in any other shape is returned as is.
 */
const COUNT_PHRASES: Record<string, string> = {
  awacy: "in AWACY",
  levvvel: "in Levvvel",
  denuvo_anti_tamper: "in the Denuvo list",
  checked: "checked",
  updated: "updated",
  failed: "failed",
  skipped: "skipped",
}

const INCOMPLETE_PHRASES: Record<string, string> = {
  levvvel_complete: "Levvvel list incomplete",
  denuvo_anti_tamper_complete: "Denuvo list incomplete",
}

const ERROR_SOURCES: Record<string, string> = {
  awacy_error: "AWACY",
  levvvel_error: "Levvvel",
  denuvo_anti_tamper_error: "Denuvo list",
  schema_error: "Database",
}

// Zero of these is not worth a mention.
const HIDE_WHEN_ZERO = new Set(["failed", "skipped", "updated"])

export const describeSourceHealthMessage = (message: string): string => {
  const trimmed = message.trim()
  if (!/^\w+=/.test(trimmed)) return trimmed

  const out: string[] = []
  for (const part of trimmed.split(" | ")) {
    const eq = part.indexOf("=")
    const key = eq === -1 ? "" : part.slice(0, eq).trim()
    const value = eq === -1 ? "" : part.slice(eq + 1).trim()

    if (key in INCOMPLETE_PHRASES) {
      if (value === "false") out.push(INCOMPLETE_PHRASES[key])
    } else if (key in ERROR_SOURCES) {
      out.push(`${ERROR_SOURCES[key]} error: ${value}`)
    } else if (key in COUNT_PHRASES && /^\d+$/.test(value)) {
      const count = Number(value)
      if (count === 0 && HIDE_WHEN_ZERO.has(key)) continue
      const phrase = COUNT_PHRASES[key]
      // The first catalog count names the unit: "1,167 games in AWACY · 435 in Levvvel".
      const unit = phrase.startsWith("in ") && out.length === 0 ? "games " : ""
      out.push(`${count.toLocaleString("en-US")} ${unit}${phrase}`)
    } else {
      out.push(part.trim())
    }
  }
  return out.join(" · ")
}
