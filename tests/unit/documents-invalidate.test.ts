import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    after: vi.fn(),
    revalidateTag: vi.fn(),
    syncDocuments: vi.fn(),
}))

vi.mock("next/cache", () => ({ revalidateTag: h.revalidateTag }))
vi.mock("next/server", () => ({ after: h.after }))
vi.mock("@/lib/documents", () => ({ syncDocuments: h.syncDocuments }))

import * as e from "@/db/queries/errors"

const callback = () => h.after.mock.calls[0][0] as () => Promise<void>

beforeEach(() => {
    h.after.mockReset()
    h.revalidateTag.mockReset()
    h.syncDocuments.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("invalidate -> document sync", () => {
    it.each([e.PROJECTS_TAG, e.CERTIFICATIONS_TAG, e.SKILLS_TAG, e.EXPERTISE_TAG, e.PROFILE_TAG, e.WORK_TAG])(
        "schedules a sync for %s, run only inside after()",
        async (tag) => {
            e.invalidate(tag)
            expect(h.revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
            expect(h.after).toHaveBeenCalledOnce()
            expect(h.syncDocuments).not.toHaveBeenCalled()
            await callback()()
            expect(h.syncDocuments).toHaveBeenCalledOnce()
        },
    )

    it.each([e.RESUMES_TAG, "unknown"])("does not schedule for %s", (tag) => {
        e.invalidate(tag)
        expect(h.revalidateTag).toHaveBeenCalledOnce()
        expect(h.after).not.toHaveBeenCalled()
    })

    it("still schedules when revalidateTag throws", () => {
        h.revalidateTag.mockImplementation(() => {
            throw new Error("no store")
        })
        expect(() => e.invalidate(e.PROJECTS_TAG)).not.toThrow()
        expect(h.after).toHaveBeenCalledOnce()
    })

    it("does not throw when after() throws", () => {
        h.after.mockImplementation(() => {
            throw new Error("outside request scope")
        })
        expect(() => e.invalidate(e.PROJECTS_TAG)).not.toThrow()
        expect(console.error).toHaveBeenCalled()
    })

    it("swallows and logs a rejected sync", async () => {
        h.syncDocuments.mockRejectedValue(new Error("gemini down"))
        e.invalidate(e.WORK_TAG)
        await expect(callback()()).resolves.toBeUndefined()
        expect(console.error).toHaveBeenCalledWith("[documents] sync failed:", expect.any(Error))
    })
})
