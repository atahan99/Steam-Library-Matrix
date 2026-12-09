import { and, eq, inArray } from "drizzle-orm"
import { getDb } from "@/lib/db/client"
import { enrichmentJobs } from "@/lib/db/schema"
import type { EnrichmentJobKind, JobPayload } from "@/lib/jobs/types"

/** Options a pending job must gain from a later request; null when the request adds nothing. */
const widenPendingPayload = (
  current: JobPayload,
  next: JobPayload
): JobPayload | null => {
  const force = Boolean(current.force || next.force)
  // No scope means the whole library, so a scope only survives when both sides have one.
  const scopeAppids =
    current.scopeAppids?.length && next.scopeAppids?.length
      ? [...new Set([...current.scopeAppids, ...next.scopeAppids])]
      : undefined
  const widened =
    force !== Boolean(current.force) ||
    (scopeAppids?.length ?? 0) !== (current.scopeAppids?.length ?? 0)
  if (!widened) return null
  // Targets changed: drop the resolved appids and cursor so the job resolves them again.
  return {
    ...next,
    force,
    scopeAppids,
    missingOnly: current.missingOnly && next.missingOnly,
  }
}

export const enqueueEnrichmentJob = async (input: {
  steamid: string
  kind: EnrichmentJobKind
  payload?: JobPayload
}): Promise<{ id: string; status: "created" | "existing" }> => {
  const db = getDb()

  // The partial unique index allows one pending/running job per profile and kind.
  const created = await db
    .insert(enrichmentJobs)
    .values({
      steamid: input.steamid,
      kind: input.kind,
      status: "pending",
      payload: input.payload ?? {},
      progress: {},
    })
    .onConflictDoNothing()
    .returning({ id: enrichmentJobs.id })

  if (created[0]?.id) {
    return { id: created[0].id, status: "created" }
  }

  const active = await db
    .select({
      id: enrichmentJobs.id,
      status: enrichmentJobs.status,
      payload: enrichmentJobs.payload,
    })
    .from(enrichmentJobs)
    .where(
      and(
        eq(enrichmentJobs.steamid, input.steamid),
        eq(enrichmentJobs.kind, input.kind),
        inArray(enrichmentJobs.status, ["pending", "running"])
      )
    )
    .limit(1)

  const existing = active[0]
  if (!existing) {
    throw new Error("Failed to enqueue job")
  }

  // shortcut: a running job keeps its payload (the worker overwrites it when the step ends); enqueue again once it finishes if the new options matter.
  const widened =
    existing.status === "pending" && input.payload
      ? widenPendingPayload((existing.payload ?? {}) as JobPayload, input.payload)
      : null
  if (widened) {
    await db
      .update(enrichmentJobs)
      .set({ payload: widened })
      .where(
        and(eq(enrichmentJobs.id, existing.id), eq(enrichmentJobs.status, "pending"))
      )
  }

  return { id: existing.id, status: "existing" }
}

export const getEnrichmentJob = async (id: string) => {
  const db = getDb()
  const rows = await db
    .select()
    .from(enrichmentJobs)
    .where(eq(enrichmentJobs.id, id))
    .limit(1)
  return rows[0] ?? null
}

export const cancelEnrichmentJob = async (
  id: string,
  steamid: string
): Promise<boolean> => {
  const db = getDb()
  const result = await db
    .update(enrichmentJobs)
    .set({
      status: "cancelled",
      finishedAt: new Date(),
    })
    .where(
      and(
        eq(enrichmentJobs.id, id),
        eq(enrichmentJobs.steamid, steamid),
        eq(enrichmentJobs.status, "pending")
      )
    )
    .returning({ id: enrichmentJobs.id })
  return Boolean(result[0]?.id)
}

export const toJobResponse = (row: {
  id: string
  steamid: string
  kind: string
  status: string
  payload: unknown
  progress: unknown
  error: string | null
  attempts: number
  createdAt: Date | null
  startedAt: Date | null
  finishedAt: Date | null
}) => ({
  id: row.id,
  steamid: row.steamid,
  kind: row.kind,
  status: row.status,
  payload: row.payload,
  progress: row.progress,
  error: row.error,
  attempts: row.attempts,
  createdAt: row.createdAt?.toISOString() ?? null,
  startedAt: row.startedAt?.toISOString() ?? null,
  finishedAt: row.finishedAt?.toISOString() ?? null,
})
