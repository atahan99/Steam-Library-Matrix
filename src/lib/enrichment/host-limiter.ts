const active = new Map<string, number>()
const waiting = new Map<string, Array<() => void>>()

/**
 * Caps in-flight requests per host for this process, so jobs for two profiles share one budget.
 * shortcut: in-process only, move it to SQLite (like steam_store_throttle) if a second worker process appears.
 */
export const withHostLimit = async <T>(
  host: string,
  max: number,
  run: () => Promise<T>
): Promise<T> => {
  while ((active.get(host) ?? 0) >= max) {
    await new Promise<void>((resolve) => {
      waiting.set(host, [...(waiting.get(host) ?? []), resolve])
    })
  }
  active.set(host, (active.get(host) ?? 0) + 1)
  try {
    return await run()
  } finally {
    active.set(host, (active.get(host) ?? 0) - 1)
    waiting.get(host)?.shift()?.()
  }
}
