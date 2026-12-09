import { NextResponse } from "next/server"
import { z } from "zod"
import { zodErrorResponse } from "@/lib/api/guard"
import { runApiRoute } from "@/lib/api/with-api-route"
import { parseSteamId } from "@/lib/steam/validate-steamid"
import {
  addBacklogItem,
  BACKLOG_STATUSES,
  getBacklogGoal,
  getBacklogItems,
  removeBacklogItem,
  updateBacklogItem,
} from "@/lib/db/profile-backlog"

type RouteContext = { params: Promise<{ steamid: string }> }

// Coerced, so "730" from a query string or a JSON string still counts.
const appidSchema = z.coerce
  .number("Invalid appid")
  .int("Invalid appid")
  .positive("Invalid appid")

const addBodySchema = z.object({ appid: appidSchema })

const patchBodySchema = z
  .object({
    appid: appidSchema,
    status: z.enum(BACKLOG_STATUSES).optional(),
    note: z
      .string()
      .max(2000, "Note is too long (max 2000 characters)")
      .nullable()
      .optional(),
  })
  .refine((body) => body.status !== undefined || body.note !== undefined, {
    message: "Nothing to update",
  })

// Unreadable JSON becomes {} so it fails the schema with a 400 instead of throwing.
const readBody = (request: Request): Promise<unknown> =>
  request.json().then((body) => body ?? {}, () => ({}))

export const GET = async (request: Request, context: RouteContext) =>
  runApiRoute(request, { tier: "default" }, async () => {
    const { steamid: raw } = await context.params
    const parsed = parseSteamId(raw)
    if (!parsed.ok) return parsed.response

    const [items, goal] = await Promise.all([
      getBacklogItems(parsed.steamid),
      getBacklogGoal(parsed.steamid),
    ])
    return NextResponse.json({ items, goal })
  })

export const POST = async (request: Request, context: RouteContext) =>
  runApiRoute(request, { tier: "default" }, async () => {
    const { steamid: raw } = await context.params
    const parsed = parseSteamId(raw)
    if (!parsed.ok) return parsed.response

    const body = addBodySchema.safeParse(await readBody(request))
    if (!body.success) return zodErrorResponse(body)

    await addBacklogItem(parsed.steamid, body.data.appid)
    return NextResponse.json({ ok: true })
  })

export const PATCH = async (request: Request, context: RouteContext) =>
  runApiRoute(request, { tier: "default" }, async () => {
    const { steamid: raw } = await context.params
    const parsed = parseSteamId(raw)
    if (!parsed.ok) return parsed.response

    const body = patchBodySchema.safeParse(await readBody(request))
    if (!body.success) return zodErrorResponse(body)
    const { appid, status, note } = body.data

    await updateBacklogItem(parsed.steamid, appid, { status, note })
    return NextResponse.json({ ok: true })
  })

export const DELETE = async (request: Request, context: RouteContext) =>
  runApiRoute(request, { tier: "default" }, async () => {
    const { steamid: raw } = await context.params
    const parsed = parseSteamId(raw)
    if (!parsed.ok) return parsed.response

    const appid = appidSchema.safeParse(
      new URL(request.url).searchParams.get("appid")
    )
    if (!appid.success) return zodErrorResponse(appid)

    await removeBacklogItem(parsed.steamid, appid.data)
    return NextResponse.json({ ok: true })
  })
