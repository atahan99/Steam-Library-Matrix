import { beforeEach, describe, expect, it, vi } from "vitest"

const getProfile = vi.fn()
const enqueueEnrichmentJob = vi.fn()

vi.mock("@/lib/db/profiles", () => ({ getProfile: (id: string) => getProfile(id) }))
vi.mock("@/lib/jobs/enqueue", () => ({
  enqueueEnrichmentJob: (input: unknown) => enqueueEnrichmentJob(input),
  getEnrichmentJob: async () => ({ id: "job-1" }),
  toJobResponse: (job: unknown) => job,
}))

import { POST } from "@/app/api/jobs/route"

const STEAMID = "76561198000000001"

const post = (body: string): Request =>
  new Request("http://localhost/api/jobs", { method: "POST", body })

describe("POST /api/jobs", () => {
  beforeEach(() => {
    getProfile.mockReset()
    enqueueEnrichmentJob.mockReset()
    enqueueEnrichmentJob.mockResolvedValue({ id: "job-1", status: "created" })
  })

  it("answers 400 for malformed JSON", async () => {
    const res = await POST(post("{not json"))
    expect(res.status).toBe(400)
    expect(enqueueEnrichmentJob).not.toHaveBeenCalled()
  })

  it("answers 404 for a profile that was never imported", async () => {
    getProfile.mockResolvedValue(null)
    const res = await POST(post(JSON.stringify({ steamid: STEAMID, kind: "hltb" })))
    expect(res.status).toBe(404)
    expect(enqueueEnrichmentJob).not.toHaveBeenCalled()
  })

  it("enqueues for a known profile", async () => {
    getProfile.mockResolvedValue({ steamid: STEAMID })
    const res = await POST(post(JSON.stringify({ steamid: STEAMID, kind: "hltb" })))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ id: "job-1", enqueueStatus: "created" })
  })
})
