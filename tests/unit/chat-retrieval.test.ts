import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    searchDocuments: vi.fn(),
}))

vi.mock("@/db/queries/documents", () => ({
    searchDocuments: h.searchDocuments,
}))

import { generateAugmentedRetrieval } from "@/utils/chat"

const query = [1, ...Array<number>(3071).fill(0)]
const ask = (input: string, embedding = query) => generateAugmentedRetrieval(input, embedding)

beforeEach(() => {
    h.searchDocuments.mockReset().mockResolvedValue([{ text: "row", score: 0.9 }])
})

describe("routing", () => {
    it.each([
        ["Show me your PROJECTS", "project"],
        ["any project certifications?", "project"],
        ["What skills do you have", "experience"],
        ["your tech stack", "experience"],
        ["technologies used", "experience"],
        ["where did you work", "experience"],
        ["years of experience", "experience"],
        ["list your certifications", "license"],
        ["are you certified", "license"],
        ["any certificate", "license"],
        ["any license", "license"],
        ["training taken", "license"],
        ["how can I contact you", "general"],
    ])("%s -> %s", async (input, type) => {
        await ask(input)
        expect(h.searchDocuments).toHaveBeenCalledWith(type, query, 30)
    })
})

describe("retrieval from the documents table", () => {
    it("uses the typed rows when there are any", async () => {
        const out = await ask("project")
        expect(out).toContain("[1] Score: 0.9000\nrow")
        expect(h.searchDocuments).toHaveBeenCalledOnce()
    })

    it("an empty type falls back to general rows", async () => {
        h.searchDocuments.mockResolvedValueOnce([]).mockResolvedValueOnce([{ text: "general row", score: 0.6 }])
        const out = await ask("certifications")
        expect(h.searchDocuments.mock.calls.map((c) => c[0])).toEqual(["license", "general"])
        expect(out).toContain("general row")
    })

    it("empty general gives empty context without a second search", async () => {
        h.searchDocuments.mockResolvedValue([])
        const out = await ask("hello")
        expect(h.searchDocuments).toHaveBeenCalledOnce()
        expect(out).not.toContain("Score:")
    })

    it("wrong-size query embedding throws without searching", async () => {
        await expect(ask("project", [1, 2, 3])).rejects.toThrow("got 3")
        expect(h.searchDocuments).not.toHaveBeenCalled()
    })
})

describe("search failures", () => {
    it("propagates a failing typed search", async () => {
        h.searchDocuments.mockRejectedValue(new Error("relation does not exist"))
        await expect(ask("project")).rejects.toThrow("relation does not exist")
    })

    it("propagates a failing general search", async () => {
        h.searchDocuments.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("down"))
        await expect(ask("project")).rejects.toThrow("down")
    })
})

describe("search timeout", () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    const hang = () => new Promise<never>(() => {})

    it.each([
        ["the typed search", () => h.searchDocuments.mockImplementation(hang)],
        ["the general search", () => h.searchDocuments.mockResolvedValueOnce([]).mockImplementationOnce(hang)],
    ])("rejects after 8s when %s hangs", async (_label, arrange) => {
        vi.useFakeTimers()
        arrange()
        let error: unknown
        const pending = ask("project").catch((e: unknown) => {
            error = e
        })
        await vi.advanceTimersByTimeAsync(7_999)
        expect(error).toBeUndefined()
        await vi.advanceTimersByTimeAsync(1)
        await pending
        expect(error).toEqual(new Error("Document search gave no answer after 8000 ms"))
    })

    it("clears the timer when the search answers in time", async () => {
        vi.useFakeTimers()
        expect(await ask("project")).toContain("row")
        expect(vi.getTimerCount()).toBe(0)
    })
})

describe("formatting", () => {
    it.each([
        [0.123456, "0.1235"],
        [1, "1.0000"],
        [0.5, "0.5000"],
        [-0.25, "-0.2500"],
    ])("score %s is printed as %s", async (score, printed) => {
        h.searchDocuments.mockResolvedValue([{ text: "t", score }])
        expect(await ask("project")).toContain(`[1] Score: ${printed}\nt`)
    })

    it("numbers chunks in order and includes the question", async () => {
        h.searchDocuments.mockResolvedValue([{ text: "a", score: 0.9 }, { text: "b", score: 0.7 }])
        expect(await ask("my project question")).toBe(
            "\nUser Question:\nmy project question\n\n\nRetrieved Context:\n[1] Score: 0.9000\na\n[2] Score: 0.7000\nb\n    ",
        )
    })
})
