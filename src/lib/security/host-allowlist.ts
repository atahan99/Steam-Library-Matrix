const stripPort = (host: string): string =>
  host.trim().toLowerCase().replace(/:\d+$/, "")

/**
 * DNS-rebinding guard: a hostile page can point its own domain at this server's
 * address, so the same-origin check alone passes. That needs a public domain, so
 * names that cannot be one are served: IP literals, localhost, mDNS (*.local) and
 * single-label LAN names. Real domains must be listed in SLM_ALLOWED_HOSTS
 * (comma-separated, port optional).
 */
export const isAllowedHost = (
  hostHeader: string | null | undefined,
  allowedHosts = ""
): boolean => {
  const host = stripPort(hostHeader ?? "")
  if (!host) return false
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true
  if (/^\[[0-9a-f:.]+\]$/.test(host)) return true
  if (host === "localhost" || host.endsWith(".localhost")) return true
  if (host.endsWith(".local") || /^[a-z0-9-]+$/.test(host)) return true
  return allowedHosts.split(",").map(stripPort).includes(host)
}
