import { afterEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { isAllowedHost } from "@/lib/security/host-allowlist"

describe("isAllowedHost", () => {
  it("allows IP literals and localhost, with or without a port", () => {
    for (const host of [
      "127.0.0.1",
      "127.0.0.1:3001",
      "192.168.1.10:3001",
      "[::1]",
      "[::1]:3001",
      "[fe80::1ff:fe23:4567:890a]:3001",
      "localhost",
      "LOCALHOST:3000",
      "app.localhost:3001",
    ]) {
      expect(isAllowedHost(host), host).toBe(true)
    }
  })

  it("rejects other names, including lookalikes", () => {
    for (const host of [
      "evil.example:3001",
      "localhost.evil.example",
      "127.0.0.1.evil.example",
      "nas.local.evil.example",
      "nas.lan",
      "",
      null,
    ]) {
      expect(isAllowedHost(host), String(host)).toBe(false)
    }
  })

  it("allows mDNS and single-label LAN names, which cannot be public domains", () => {
    for (const host of ["nas.local", "Media-Server.local:3001", "nas", "my-server:3001"]) {
      expect(isAllowedHost(host), host).toBe(true)
    }
  })

  it("allows names from SLM_ALLOWED_HOSTS regardless of port or case", () => {
    const allowed = "nas.lan, Games.Example.com:8443"
    expect(isAllowedHost("nas.lan:3001", allowed)).toBe(true)
    expect(isAllowedHost("games.example.com", allowed)).toBe(true)
    expect(isAllowedHost("other.lan", allowed)).toBe(false)
    expect(isAllowedHost("evil.example", "")).toBe(false)
  })
})

describe("proxy host check", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const run = async (host: string) => {
    const { proxy } = await import("@/proxy")
    return proxy(new NextRequest(`http://${host}/api/health`, { headers: { host } }))
  }

  it("answers 403 for a foreign Host and passes an IP literal through", async () => {
    expect((await run("evil.example:3001")).status).toBe(403)
    const ok = await run("127.0.0.1:3001")
    expect(ok.status).toBe(200)
    expect(ok.headers.get("Content-Security-Policy")).toContain("script-src")
  })

  it("passes a name listed in SLM_ALLOWED_HOSTS", async () => {
    vi.stubEnv("SLM_ALLOWED_HOSTS", "nas.lan")
    expect((await run("nas.lan:3001")).status).toBe(200)
  })
})
