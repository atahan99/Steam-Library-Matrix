import { NextResponse } from "next/server"
import { z } from "zod"
import { requireDbConfigured } from "@/lib/api/guard"
import { runApiRoute } from "@/lib/api/with-api-route"
import { fetchDashboardGameDetail } from "@/lib/db/dashboard"
import { parseSteamIdFromParams } from "@/lib/steam/validate-steamid"

const appidSchema = z
  .string()
  .regex(/^[1-9]\d{0,9}$/, "Invalid appid (expected a positive integer)")
  .transform(Number)

export const GET = async (
  request: Request,
  context: { params: Promise<{ steamid: string; appid: string }> }
) =>
  runApiRoute(request, { tier: "read" }, async () => {
    const dbGuard = await requireDbConfigured()
    if (dbGuard) return dbGuard

    const { steamid, appid } = await context.params
    const parsed = parseSteamIdFromParams(steamid)
    if (!parsed.ok) return parsed.response

    const parsedAppid = appidSchema.safeParse(appid)
    if (!parsedAppid.success) {
      return NextResponse.json(
        { error: parsedAppid.error.issues[0]?.message ?? "Invalid appid" },
        { status: 400 }
      )
    }

    const detail = await fetchDashboardGameDetail(parsed.steamid, parsedAppid.data)
    if (!detail) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 })
    }
    return NextResponse.json(detail)
  })
