import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { DocumentSources } from "@/db/queries/documents"

const h = vi.hoisted(() => ({
    embedContent: vi.fn(),
    getDocumentSources: vi.fn(),
    listDocumentHashes: vi.fn(),
    applyDocuments: vi.fn(),
}))

vi.mock("@google/genai", () => ({
    GoogleGenAI: class {
        models = { embedContent: h.embedContent }
    },
}))
vi.mock("@/db/queries/documents", () => ({
    getDocumentSources: h.getDocumentSources,
    listDocumentHashes: h.listDocumentHashes,
    applyDocuments: h.applyDocuments,
}))

type Mod = typeof import("@/lib/documents")
let mod: Mod
const sources: DocumentSources = { projects: [], certifications: [], skills: [], expertise: [], work: [], profile: null }
const vector = (length = 3072) => ({ embeddings: [{ values: Array<number>(length).fill(0.1) }] })
const embeddingsArg = () => h.applyDocuments.mock.calls[0][1] as Map<string, number[]>
const docs = () => mod.buildDocuments(sources)
const populated = [{ source_type: "project", source_id: "99", content_hash: "old" }]

beforeEach(async () => {
    vi.resetModules()
    vi.stubEnv("GOOGLE_GEMINI_API_KEY", "dummy-key")
    vi.stubEnv("GOOGLE_EMBEDDING_MODEL", "dummy-model")
    for (const fn of Object.values(h)) fn.mockReset()
    h.getDocumentSources.mockResolvedValue(sources)
    h.listDocumentHashes.mockResolvedValue([])
    h.applyDocuments.mockResolvedValue({ upserted: 0, deleted: 0 })
    h.embedContent.mockResolvedValue(vector())
    vi.spyOn(console, "error").mockImplementation(() => {})
    mod = await import("@/lib/documents")
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
})

async function syncWithBackoff() {
    vi.useFakeTimers()
    const p = mod.syncDocuments()
    await vi.runAllTimersAsync()
    return p
}

describe("syncDocuments", () => {
    it("makes no embed calls when every stored hash matches", async () => {
        h.listDocumentHashes.mockResolvedValue(docs())
        await expect(mod.syncDocuments()).resolves.toEqual({ upserted: 0, deleted: 0, failed: 0, total: 2 })
        expect(h.embedContent).not.toHaveBeenCalled()
        expect(h.applyDocuments).toHaveBeenCalledOnce()
        expect(embeddingsArg().size).toBe(0)
    })

    it("still applies when nothing is pending, so stale rows get deleted", async () => {
        h.listDocumentHashes.mockResolvedValue([...docs(), { source_type: "project", source_id: "99", content_hash: "old" }])
        h.applyDocuments.mockResolvedValue({ upserted: 0, deleted: 1 })
        await expect(mod.syncDocuments()).resolves.toMatchObject({ deleted: 1 })
        expect(h.embedContent).not.toHaveBeenCalled()
    })

    it("embeds only the changed document", async () => {
        const [contact, education] = docs()
        h.listDocumentHashes.mockResolvedValue([contact, { ...education, content_hash: "old" }])
        await mod.syncDocuments()
        expect(h.embedContent).toHaveBeenCalledOnce()
        expect(h.embedContent).toHaveBeenCalledWith({ model: "dummy-model", contents: education.text })
        expect([...embeddingsArg().keys()]).toEqual([education.content_hash])
    })

    it("counts a failing doc in `failed` after 3 attempts and still applies the others", async () => {
        const [contact, education] = docs()
        h.embedContent.mockImplementation(async ({ contents }: { contents: string }) => {
            if (contents === contact.text) throw new Error("quota")
            return vector()
        })
        h.listDocumentHashes.mockResolvedValue(populated)
        h.applyDocuments.mockResolvedValue({ upserted: 1, deleted: 0 })
        await expect(syncWithBackoff()).resolves.toEqual({ upserted: 1, deleted: 0, failed: 1, total: 2 })
        expect(h.embedContent.mock.calls.filter(([a]) => a.contents === contact.text)).toHaveLength(3)
        expect([...embeddingsArg().keys()]).toEqual([education.content_hash])
    })

    it.each([
        ["one embed fails", 1],
        ["every embed fails", 2],
    ])("empty table: writes nothing when %s (all or nothing)", async (_label, failures) => {
        const failing = docs().slice(0, failures).map((d) => d.text)
        h.embedContent.mockImplementation(async ({ contents }: { contents: string }) => {
            if (failing.includes(contents)) throw new Error("quota")
            return vector()
        })
        await expect(syncWithBackoff()).resolves.toEqual({ upserted: 0, deleted: 0, failed: failures, total: 2 })
        expect(h.applyDocuments).not.toHaveBeenCalled()
    })

    it("empty table: applies when every embed succeeds", async () => {
        h.applyDocuments.mockResolvedValue({ upserted: 2, deleted: 0 })
        await expect(mod.syncDocuments()).resolves.toEqual({ upserted: 2, deleted: 0, failed: 0, total: 2 })
        expect(embeddingsArg().size).toBe(2)
    })

    it("recovers when a retry succeeds", async () => {
        h.embedContent.mockRejectedValueOnce(new Error("blip"))
        await expect(syncWithBackoff()).resolves.toMatchObject({ failed: 0 })
        expect(embeddingsArg().size).toBe(2)
    })

    it.each([0, 768, 3071, 3073])("a vector of length %i fails", async (length) => {
        h.listDocumentHashes.mockResolvedValue(populated)
        h.embedContent.mockResolvedValue(vector(length))
        await expect(syncWithBackoff()).resolves.toMatchObject({ failed: 2 })
        expect(embeddingsArg().size).toBe(0)
    })

    it("a response without embeddings fails", async () => {
        h.listDocumentHashes.mockResolvedValue(populated)
        h.embedContent.mockResolvedValue({})
        await expect(syncWithBackoff()).resolves.toMatchObject({ failed: 2 })
    })

    it.each(["GOOGLE_GEMINI_API_KEY", "GOOGLE_EMBEDDING_MODEL"])("throws before any IO when %s is missing", async (name) => {
        vi.stubEnv(name, "")
        await expect(mod.syncDocuments()).rejects.toThrow(/needs GOOGLE_GEMINI_API_KEY and GOOGLE_EMBEDDING_MODEL/)
        expect(h.getDocumentSources).not.toHaveBeenCalled()
        expect(h.embedContent).not.toHaveBeenCalled()
        expect(h.applyDocuments).not.toHaveBeenCalled()
    })

    it("runs at most 3 embeddings at once", async () => {
        const many = {
            ...sources,
            expertise: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, title: `t${i}`, description: "d" })),
        } as unknown as DocumentSources
        h.getDocumentSources.mockResolvedValue(many)
        let active = 0
        let peak = 0
        h.embedContent.mockImplementation(async () => {
            peak = Math.max(peak, ++active)
            await new Promise((r) => setTimeout(r, 1))
            active--
            return vector()
        })
        await expect(syncWithBackoff()).resolves.toMatchObject({ failed: 0, total: 10 })
        expect(peak).toBe(3)
    })
})

describe("syncDocuments coalescer", () => {
    const deferredApply = () => {
        const gates: { resolve: (v: { upserted: number; deleted: number }) => void; reject: (e: Error) => void }[] = []
        h.applyDocuments.mockImplementation(
            () => new Promise((resolve, reject) => gates.push({ resolve, reject })),
        )
        return gates
    }
    const ok = { upserted: 0, deleted: 0 }

    it("calls during a run share a single trailing run that starts after it", async () => {
        const gates = deferredApply()
        const first = mod.syncDocuments()
        await vi.waitFor(() => expect(gates).toHaveLength(1))

        const second = mod.syncDocuments()
        const third = mod.syncDocuments()
        expect(second).not.toBe(first)
        expect(third).toBe(second)
        expect(h.getDocumentSources).toHaveBeenCalledTimes(1)

        gates[0].resolve(ok)
        await first
        await vi.waitFor(() => expect(gates).toHaveLength(2))
        gates[1].resolve({ upserted: 5, deleted: 0 })
        await expect(second).resolves.toMatchObject({ upserted: 5 })
        expect(h.getDocumentSources).toHaveBeenCalledTimes(2)
    })

    it("a call during the trailing run queues another run", async () => {
        const gates = deferredApply()
        const first = mod.syncDocuments()
        await vi.waitFor(() => expect(gates).toHaveLength(1))
        const second = mod.syncDocuments()
        gates[0].resolve(ok)
        await first
        await vi.waitFor(() => expect(gates).toHaveLength(2))
        const third = mod.syncDocuments()
        expect(third).not.toBe(second)
        gates[1].resolve(ok)
        await second
        await vi.waitFor(() => expect(gates).toHaveLength(3))
        gates[2].resolve(ok)
        await third
    })

    it("the trailing run still happens when the current run rejects", async () => {
        const gates = deferredApply()
        const first = mod.syncDocuments()
        const firstResult = first.catch((e: Error) => e.message)
        await vi.waitFor(() => expect(gates).toHaveLength(1))
        const second = mod.syncDocuments()
        gates[0].reject(new Error("db down"))
        expect(await firstResult).toBe("db down")
        await vi.waitFor(() => expect(gates).toHaveLength(2))
        gates[1].resolve(ok)
        await expect(second).resolves.toMatchObject({ failed: 0 })
    })

    it("is idle again after a failed run", async () => {
        h.applyDocuments.mockRejectedValueOnce(new Error("once"))
        await expect(mod.syncDocuments()).rejects.toThrow("once")
        await expect(mod.syncDocuments()).resolves.toMatchObject({ failed: 0 })
    })
})
