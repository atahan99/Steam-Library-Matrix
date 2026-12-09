import { getRuntimeEnv } from "@/lib/env/runtime-env"

/** Levvvel's terms forbid scraping, so its kernel anti-cheat list is only fetched on request. */
export const isLevvvelEnabled = (): boolean =>
  getRuntimeEnv("SLM_ENABLE_LEVVVEL") === "true"
