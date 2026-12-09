import { NextResponse } from "next/server"
import { isDbConfiguredAtRuntime, getRawSqlite, prepareDbEnv } from "@/lib/db/client"
import { isSteamApiKeyConfigured } from "@/lib/steam/steam-api"

// Not rate limited: the Compose healthcheck and uptime probes must never get a 429.
export const GET = async () => {
  await prepareDbEnv()

  const steamApiKey = isSteamApiKeyConfigured() ? ("ok" as const) : ("missing" as const)

  if (!(await isDbConfiguredAtRuntime())) {
    return NextResponse.json({ ok: true, db: "unconfigured" as const, steamApiKey })
  }

  try {
    getRawSqlite().prepare("select 1").get()
    return NextResponse.json({ ok: true, db: "ok" as const, steamApiKey })
  } catch (error) {
    console.error("[api/health] database ping failed", error)
    return NextResponse.json(
      { ok: false, db: "error" as const, steamApiKey },
      { status: 503 }
    )
  }
}
