export const runtime = "nodejs"

const EMBED_WORKER_GLOBAL_KEY = "__slm_embed_job_worker__"

export const register = async () => {
  // Next also compiles this file for the Edge runtime, where the worker's Node APIs do not exist.
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  if (process.env.SLM_EMBED_JOB_WORKER !== "true") return

  const globalState = globalThis as typeof globalThis & {
    [EMBED_WORKER_GLOBAL_KEY]?: boolean
  }
  if (globalState[EMBED_WORKER_GLOBAL_KEY]) return
  globalState[EMBED_WORKER_GLOBAL_KEY] = true

  const { getEmbedWorkerIntervalMs, getWorkerMaxParallelTicks } = await import(
    "@/lib/jobs/batch-config"
  )
  const { scheduleEnrichmentWorkerTick } = await import(
    "@/lib/jobs/worker-tick-scheduler"
  )
  const intervalMs = getEmbedWorkerIntervalMs()

  try {
    const { prepareWorkerOnBoot } = await import("@/lib/jobs/worker")
    await prepareWorkerOnBoot()
  } catch (error) {
    console.error("[instrumentation] worker boot cleanup failed", error)
  }

  scheduleEnrichmentWorkerTick()
  setInterval(() => scheduleEnrichmentWorkerTick(), intervalMs)
  console.log(
    `[instrumentation] embedded enrichment job worker started (interval=${intervalMs}ms, parallelTicks=${getWorkerMaxParallelTicks()})`
  )
}
