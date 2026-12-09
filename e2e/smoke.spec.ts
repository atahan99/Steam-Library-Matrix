import { expect, test } from "@playwright/test"

const DEMO = "/dashboard/76561190000000001"

const PAGES = [
  { path: "/", heading: /Your library, decoded/i },
  { path: "/about", heading: /Your Steam library in one place/i },
  { path: DEMO, heading: /Overview/i },
  { path: `${DEMO}/library`, heading: /Library/i },
  { path: `${DEMO}/random`, heading: /Backlog/i },
  { path: `${DEMO}/genres`, heading: /Genres/i },
  { path: `${DEMO}/howlongtobeat`, heading: /HowLongToBeat/i },
  { path: "/this-page-does-not-exist", heading: /Page not found/i, status: 404 },
  // Status left unchecked: 404 when rendered in one piece, 200 once a loading.tsx streams the shell first.
  { path: "/dashboard/not-a-steamid", heading: /Page not found/i, status: null },
  // A valid SteamID64 that was never imported offers the import form instead of a 404.
  { path: "/dashboard/76561190000000002", heading: /Not imported yet/i },
]

// Images from Steam's CDN can fail in CI; those aren't app bugs.
const isIgnorable = (text: string) => text.startsWith("Failed to load resource")

for (const { path, heading, status = 200 } of PAGES) {
  test(`${path} renders without console errors`, async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`))
    page.on("console", (message) => {
      if (message.type() === "error" && !isIgnorable(message.text())) {
        errors.push(`console: ${message.text()}`)
      }
    })

    const response = await page.goto(path, { waitUntil: "networkidle" })
    if (status !== null) expect(response?.status()).toBe(status)
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible()
    // CSP violations and React hydration errors (#418 etc.) land here.
    expect(errors).toEqual([])
  })
}

// Base UI injects a <style> tag when a Select opens; without the CSP nonce it is blocked.
test("opening a select does not violate the CSP", async ({ page }) => {
  const errors: string[] = []
  page.on("console", (message) => {
    if (message.type() === "error" && !isIgnorable(message.text())) errors.push(message.text())
  })
  await page.goto(`${DEMO}/library`, { waitUntil: "networkidle" })
  await page.getByRole("combobox").first().click()
  await expect(page.getByRole("listbox")).toBeVisible()
  expect(errors).toEqual([])
})
