import { fetchWithTimeout } from "@/lib/utils/fetch-with-timeout"

// The wiki refuses anonymous api.php cargoquery calls; its export page serves
// the same table to any client.
const EXPORT_URL = "https://www.applegamingwiki.com/wiki/Special:CargoExport"
const PAGE_SIZE = 500
const MAX_PAGES = 20
const USER_AGENT = "Steam-Library-Matrix/1.0"

export type AppleGamingWikiRow = {
  pageName: string
  native: string
  rosetta2: string
  crossover: string
  parallels: string
}

const buildUrl = (offset: number): string => {
  const params = new URLSearchParams({
    format: "json",
    tables: "Compatibility_macOS",
    // Cargo rejects raw "_pageName" as an output field — alias it.
    fields: "_pageName=page,native,rosetta_2,crossover,parallels",
    limit: String(PAGE_SIZE),
    offset: String(offset),
  })
  return `${EXPORT_URL}?${params.toString()}`
}

// Cargo returns field names with underscores replaced by spaces (e.g. "rosetta 2").
const readField = (
  title: Record<string, unknown>,
  ...keys: string[]
): string => {
  for (const key of keys) {
    // The export sends an all-digit page name ("2048") as a JSON number.
    if (title[key] != null) return String(title[key])
  }
  return ""
}

/** Fetch the full AppleGamingWiki macOS compatibility table (paginated). */
export const fetchAppleGamingWikiCatalog = async (): Promise<
  AppleGamingWikiRow[]
> => {
  const rows: AppleGamingWikiRow[] = []

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const res = await fetchWithTimeout(buildUrl(page * PAGE_SIZE), {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      cache: "no-store",
    })
    if (!res.ok) {
      throw new Error(`AppleGamingWiki request failed: HTTP ${res.status}`)
    }

    // An error comes back as an HTML page, so anything but an array is a failure.
    const items: unknown = await res.json().catch(() => null)
    if (!Array.isArray(items)) {
      throw new Error("AppleGamingWiki export did not return a JSON array")
    }

    for (const title of items as Array<Record<string, unknown>>) {
      const pageName = readField(title, "page", "_pageName").trim()
      if (!pageName) continue
      rows.push({
        pageName,
        native: readField(title, "native"),
        rosetta2: readField(title, "rosetta 2", "rosetta_2"),
        crossover: readField(title, "crossover"),
        parallels: readField(title, "parallels"),
      })
    }

    if (items.length < PAGE_SIZE) break
  }

  return rows
}
