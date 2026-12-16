import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    syncDocuments: vi.fn(),
}))

vi.mock("@/lib/auth", () => ({ requireAdmin: h.requireAdmin }))
vi.mock("@/lib/documents", () => ({ syncDocuments: h.syncDocuments }))

import { resyncChatbot } from "@/app/admin/(dashboard)/resync-actions"

beforeEach(() => {
    h.requireAdmin.mockReset().mockResolvedValue({ email: "admin@example.com" })
    h.syncDocuments.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("resyncChatbot", () => {
    it("rejects with the requireAdmin redirect and never syncs", async () => {
        h.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"))
        await expect(resyncChatbot()).rejects.toThrow("NEXT_REDIRECT")
        expect(h.syncDocuments).not.toHaveBeenCalled()
    })

    it("checks the admin before syncing and returns the counts", async () => {
        h.syncDocuments.mockResolvedValue({ upserted: 2, deleted: 1, failed: 0, total: 9 })
        await expect(resyncChatbot()).resolves.toEqual({ ok: true, upserted: 2, deleted: 1, failed: 0, total: 9 })
        expect(h.requireAdmin.mock.invocationCallOrder[0]).toBeLessThan(h.syncDocuments.mock.invocationCallOrder[0])
    })

    it("returns a safe error when the sync throws", async () => {
        h.syncDocuments.mockRejectedValue(new Error("api key sk-secret at postgres://internal"))
        const result = await resyncChatbot()
        expect(result).toEqual({ ok: false, error: "Could not resync the chatbot. Check the server logs and try again." })
        expect(JSON.stringify(result)).not.toMatch(/sk-secret|postgres/)
        expect(console.error).toHaveBeenCalled()
    })
})
