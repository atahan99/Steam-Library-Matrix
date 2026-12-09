import { beforeEach, describe, expect, it, vi } from "vitest"

// Lives under src/lib because vitest only collects tests from there.
const fetchDashboardGameDetail = vi.fn()

vi.mock("@/lib/db/client", () => ({ isDbConfiguredAtRuntime: async () => true }))
vi.mock("@/lib/db/dashboard", () => ({
  fetchDashboardGameDetail: (steamid: string, appid: number) =>
    fetchDashboardGameDetail(steamid, appid),
}))

import { GET } from "@/app/api/dashboard/[steamid]/game/[appid]/route"

const STEAMID = "76561198000000001"

const get = (steamid: string, appid: string) =>
  GET(new Request(`http://localhost/api/dashboard/${steamid}/game/${appid}`), {
    params: Promise.resolve({ steamid, appid }),
  })

describe("GET /api/dashboard/[steamid]/game/[appid]", () => {
  beforeEach(() => {
    fetchDashboardGameDetail.mockReset()
  })

  it.each(["abc", "0", "-5", "1.5", "12abc", "99999999999"])(
    "answers 400 for appid %s",
    async (appid) => {
      const res = await get(STEAMID, appid)
      expect(res.status).toBe(400)
      expect(fetchDashboardGameDetail).not.toHaveBeenCalled()
    }
  )

  it("answers 400 for a malformed steamid", async () => {
    const res = await get("not-a-steamid", "730")
    expect(res.status).toBe(400)
    expect(fetchDashboardGameDetail).not.toHaveBeenCalled()
  })

  it("answers 404 when the profile neither owns nor wishlists the game", async () => {
    fetchDashboardGameDetail.mockResolvedValue(null)
    const res = await get(STEAMID, "730")
    expect(res.status).toBe(404)
    expect(fetchDashboardGameDetail).toHaveBeenCalledWith(STEAMID, 730)
  })

  it("answers 200 with the dialog-only fields", async () => {
    const detail = {
      steamspy: { owners: "0 .. 20,000", ccu: 12, tags: ["Action", "RPG"] },
      hltb: { reviewScore: 88 },
    }
    fetchDashboardGameDetail.mockResolvedValue(detail)
    const res = await get(STEAMID, "730")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(detail)
  })
})
