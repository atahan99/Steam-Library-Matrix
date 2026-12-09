import { connection } from "next/server"

/** Trimmed process.env value; empty counts as unset. Next and `tsx --env-file` load .env files. */
export const getRuntimeEnv = (name: string): string | undefined =>
  process.env[name]?.trim() || undefined

let inNextRequestScope: boolean | undefined

export const isNextDynamicApiScopeError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false
  return error.message.includes("called outside a request scope")
}

const isOutsideRequestScopeError = isNextDynamicApiScopeError

/** Fetch init safe for workers, CLI, and Next `after()` callbacks. */
export const nextFetchInit = (revalidate = 0): RequestInit => {
  if (process.env.SLM_CLI === "1") return {}
  if (inNextRequestScope === false) return {}
  if (inNextRequestScope === true) return { next: { revalidate } }
  return {}
}

/** Ensures server env is read at request time (Docker / standalone). */
export const prepareServerEnv = async (): Promise<void> => {
  if (process.env.SLM_CLI === "1") {
    inNextRequestScope = false
    return
  }
  if (inNextRequestScope !== undefined) return

  try {
    await connection()
    inNextRequestScope = true
  } catch (error) {
    if (isOutsideRequestScopeError(error)) {
      inNextRequestScope = false
      return
    }
    throw error
  }
}

/** Reset cached request-scope detection (tests only). */
export const resetServerEnvScopeForTests = (): void => {
  inNextRequestScope = undefined
}

export const markInNextRequestScopeForTests = (value: boolean): void => {
  inNextRequestScope = value
}
