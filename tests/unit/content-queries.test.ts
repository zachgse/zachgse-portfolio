import { beforeEach, describe, expect, it, vi } from "vitest"
import { makeChain } from "../helpers"

const h = vi.hoisted(() => ({
    results: [] as unknown[],
    chains: [] as Array<{ calls: Record<string, unknown[][]> }>,
    revalidateTag: vi.fn(),
}))

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: h.revalidateTag }))

vi.mock("@/db", async () => {
    const schema = await import("@/db/schema")
    // each builder call consumes the next queued result (last one repeats)
    const make = () => {
        const r = h.results.length > 1 ? h.results.shift() : h.results[0]
        const { chain, calls } = makeChain(r)
        h.chains.push({ calls })
        chain.onConflictDoUpdate = vi.fn((...a: unknown[]) => {
            ;(calls.onConflictDoUpdate ??= []).push(a)
            return chain
        })
        return chain
    }
    const ops = { select: vi.fn(make), insert: vi.fn(make), update: vi.fn(make), delete: vi.fn(make) }
    return { ...schema, db: { ...ops, transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(ops)) } }
})

import * as q from "@/db/queries"

const queued = (...r: unknown[]) => {
    h.results = r
}
const calls = (name: string) => h.chains.flatMap((c) => c.calls[name] ?? [])

beforeEach(() => {
    h.results = []
    h.chains.length = 0
    h.revalidateTag.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe.each([
    ["resume", q.deleteResume, q.RESUMES_TAG],
    ["skill", q.deleteSkill, q.SKILLS_TAG],
    ["expertise", q.deleteExpertise, q.EXPERTISE_TAG],
    ["work", q.deleteWorkExperience, q.WORK_TAG],
] as const)("delete %s", (_l, del, tag) => {
    it("NotFoundError when nothing deleted, no invalidation", async () => {
        queued([])
        await expect(del(1)).rejects.toBeInstanceOf(q.NotFoundError)
        expect(h.revalidateTag).not.toHaveBeenCalled()
    })
    it("invalidates the tag on success", async () => {
        queued([{ id: 1 }])
        await expect(del(1)).resolves.toBeUndefined()
        expect(h.revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
    })
    it("rejects invalid ids before touching the db", async () => {
        await expect(del(0)).rejects.toBeInstanceOf(q.ValidationError)
        expect(h.chains).toHaveLength(0)
    })
})

describe("resumes", () => {
    it("updateResume ignores is_active (only label/file written)", async () => {
        queued([{ id: 1, label: "x" }])
        await q.updateResume(1, { label: "x", is_active: true })
        expect(calls("set")[0][0]).toEqual({ label: "x" })
    })
    it("updateResume with only is_active is an empty patch", async () => {
        await expect(q.updateResume(1, { is_active: true })).rejects.toThrow()
        expect(h.chains).toHaveLength(0)
    })
    it("updateResume NotFound", async () => {
        queued([])
        await expect(q.updateResume(1, { label: "x" })).rejects.toBeInstanceOf(q.NotFoundError)
    })
    it("createResume is_active true deactivates others first, then inserts", async () => {
        queued([{ id: 2 }])
        await q.createResume({ label: "a", file_url: "/a.pdf", is_active: true })
        expect(calls("set")[0][0]).toEqual({ is_active: false })
        expect(calls("values")[0][0]).toMatchObject({ label: "a", is_active: true })
        expect(h.revalidateTag).toHaveBeenCalledWith(q.RESUMES_TAG, { expire: 0 })
    })
    it("createResume default does not deactivate others", async () => {
        queued([{ id: 2 }])
        await q.createResume({ label: "a", file_url: "/a.pdf" })
        expect(calls("set")).toHaveLength(0)
        expect(calls("values")[0][0]).toMatchObject({ is_active: false })
    })
    it("setCurrentResume: NotFound when missing; otherwise deactivates others then activates", async () => {
        queued([])
        await expect(q.setCurrentResume(9)).rejects.toBeInstanceOf(q.NotFoundError)
        expect(h.revalidateTag).not.toHaveBeenCalled()
        h.chains.length = 0
        queued([{ id: 3 }], [], [{ id: 3, is_active: true }])
        await q.setCurrentResume(3)
        expect(calls("set").map((c) => c[0])).toEqual([{ is_active: false }, { is_active: true }])
        expect(h.revalidateTag).toHaveBeenCalledWith(q.RESUMES_TAG, { expire: 0 })
    })
})

describe("updateWorkExperience partial dates", () => {
    const stored = { id: 1, started_at: "2022-08-01", ended_at: "2023-01-01" }
    it("only started_at after stored ended_at -> ValidationError on ended_at", async () => {
        queued([stored])
        const err = await q.updateWorkExperience(1, { started_at: "2024-01-01" }).catch((e) => e)
        expect(err).toBeInstanceOf(q.ValidationError)
        expect(err.fieldErrors).toHaveProperty("ended_at")
        expect(calls("set")).toHaveLength(0)
    })
    it("only ended_at before stored started_at -> ValidationError", async () => {
        queued([stored])
        await expect(q.updateWorkExperience(1, { ended_at: "2022-01-01" })).rejects.toBeInstanceOf(q.ValidationError)
    })
    it("ended_at null (Present) with stored row passes", async () => {
        queued([stored], [{ ...stored, ended_at: null }])
        await q.updateWorkExperience(1, { ended_at: null })
        expect(calls("set")[0][0]).toEqual({ ended_at: null })
    })
    it("only one date but row missing -> NotFound", async () => {
        queued([])
        await expect(q.updateWorkExperience(1, { ended_at: "2024-01-01" })).rejects.toBeInstanceOf(q.NotFoundError)
    })
    it("both dates valid skip the stored-row lookup", async () => {
        queued([{ ...stored }])
        await q.updateWorkExperience(1, { started_at: "2022-01-01", ended_at: "2022-02-01" })
        expect(calls("from")).toHaveLength(0)
    })
    it("empty patch rejected; invalid both dates rejected", async () => {
        await expect(q.updateWorkExperience(1, {})).rejects.toThrow()
        await expect(q.updateWorkExperience(1, { started_at: "2024-01-01", ended_at: "2023-01-01" })).rejects.toBeInstanceOf(q.ValidationError)
    })
})

describe("upsertProfile", () => {
    it("always id 1 (ignores a client id), invalidates, requires full shape", async () => {
        queued([{ id: 1 }])
        await q.upsertProfile({ name: "n", photo: "/p.png", email: "a@b.co", bio: "b", id: 99 })
        expect(calls("values")[0][0]).toMatchObject({ id: 1 })
        expect(h.revalidateTag).toHaveBeenCalledWith(q.PROFILE_TAG, { expire: 0 })
        await expect(q.upsertProfile({ name: "n" })).rejects.toBeInstanceOf(q.ValidationError)
    })
})
