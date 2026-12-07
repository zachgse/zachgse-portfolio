import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ fns: {} as Record<string, ReturnType<typeof import("vitest").vi.fn>> }))

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }))
vi.mock("@/db/queries", async () => {
    const errors = await import("@/db/queries/errors")
    const names = [
        "listProjects", "countProjects", "createProject", "getProjectById", "getProjectBySlug", "updateProject", "setProjectActive",
        "listCertifications", "countCertifications", "createCertification", "getCertificationById", "updateCertification", "setCertificationActive",
    ]
    for (const n of names) h.fns[n] = vi.fn()
    return {
        ConflictError: errors.ConflictError,
        DatabaseError: errors.DatabaseError,
        NotFoundError: errors.NotFoundError,
        ValidationError: errors.ValidationError,
        ...h.fns,
    }
})

import type { Content } from "@google/genai"
import { AssistantRequestError, MAX_ITERATIONS, getFunctionDeclarations, runAssistant, type AssistantRequest, type GeminiLike } from "@/lib/assistant"

const f = h.fns
type H = NonNullable<AssistantRequest["history"]>

type Part = NonNullable<Content["parts"]>[number]
const fc = (name: string, args: Record<string, unknown> = {}): Part => ({ functionCall: { name, args } })
const modelTurn = (...parts: Part[]) => ({ candidates: [{ content: { role: "model", parts } }] })

const fakeClient = (...responses: unknown[]) => {
    // runAssistant mutates the history array after each call; snapshot it so assertions see what was sent.
    const queue = [...responses]
    const generateContent = vi.fn(async (p: { contents: unknown; model?: string; config?: { tools: { functionDeclarations: unknown[] }[]; automaticFunctionCalling: unknown; systemInstruction: string } }) => {
        p.contents = structuredClone(p.contents)
        return queue.shift()
    })
    return { client: { models: { generateContent } } as unknown as GeminiLike, generateContent }
}
const deps = (client: GeminiLike) => ({ client, model: "test-model", now: () => new Date("2026-05-01T00:00:00Z") })

const newProject = { name: "n", slug: "s", description: "d", developed_at: "2025-01-01", tags: [], images: [], is_active: true }

/** Drives a write to the confirm state and returns the history to resume from. */
const toConfirm = async (call: Part = fc("set_project_active", { id: 1, active: false })) => {
    const { client } = fakeClient(modelTurn(call))
    const r = await runAssistant({ history: [], message: "do it" }, deps(client))
    if (r.status !== "confirm") throw new Error("expected confirm")
    return r
}

beforeEach(() => {
    for (const fn of Object.values(f)) fn.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("getFunctionDeclarations", () => {
    it("has 10 declarations with JSON-schema object params and no $schema", () => {
        const decls = getFunctionDeclarations()
        expect(decls).toHaveLength(10)
        for (const d of decls) {
            const s = d.parametersJsonSchema as Record<string, unknown>
            expect(d.name).toBeTruthy()
            expect(s.type).toBe("object")
            expect(s).not.toHaveProperty("$schema")
        }
    })
})

describe("runAssistant", () => {
    it("plain reply", async () => {
        const { client } = fakeClient(modelTurn({ text: "Hello" }))
        const r = await runAssistant({ history: [], message: "hi" }, deps(client))
        expect(r).toMatchObject({ status: "reply", text: "Hello", mutated: false, actions: [] })
    })

    it("sends tools, manual function calling, the model and today's date", async () => {
        const { client, generateContent } = fakeClient(modelTurn({ text: "ok" }))
        await runAssistant({ history: [], message: "hi" }, deps(client))
        const arg = generateContent.mock.calls[0][0]
        expect(arg.model).toBe("test-model")
        expect(arg.config!.automaticFunctionCalling).toEqual({ disable: true })
        expect(arg.config!.tools[0].functionDeclarations).toHaveLength(10)
        expect(arg.config!.systemInstruction).toContain("2026-05-01")
    })

    it("read call auto-runs, then replies", async () => {
        f.listProjects.mockResolvedValue([{ id: 1 }])
        f.countProjects.mockResolvedValue(1)
        const { client, generateContent } = fakeClient(modelTurn(fc("list_projects")), modelTurn({ text: "You have 1 project" }))
        const r = await runAssistant({ history: [], message: "list" }, deps(client))
        expect(r.status).toBe("reply")
        expect(generateContent).toHaveBeenCalledTimes(2)
        const resp = (r.history[2].parts![0] as { functionResponse: { response: unknown } }).functionResponse.response
        expect(resp).toEqual({ items: [{ id: 1 }], total: 1 })
    })

    it("write call returns confirm and does NOT execute", async () => {
        const r = await toConfirm()
        expect(r.pending).toEqual({ name: "set_project_active", title: "Show or hide project", args: { id: 1, active: false } })
        expect(r.mutated).toBe(false)
        expect(f.setProjectActive).not.toHaveBeenCalled()
        expect(f.getProjectById).not.toHaveBeenCalled()
    })

    it("approve executes once and sets mutated", async () => {
        const c = await toConfirm()
        f.setProjectActive.mockResolvedValue({ id: 1, is_active: false })
        const { client } = fakeClient(modelTurn({ text: "Hidden." }))
        const r = await runAssistant({ history: c.history as H, decision: "approve" }, deps(client))
        expect(f.setProjectActive).toHaveBeenCalledTimes(1)
        expect(f.setProjectActive).toHaveBeenCalledWith(1, false)
        expect(r).toMatchObject({ status: "reply", mutated: true, actions: [{ name: "set_project_active", status: "done" }] })
    })

    it("approve with invalid args returns a functionResponse error and skips the DAL", async () => {
        const c = await toConfirm(fc("set_project_active", { id: "abc", active: "yes" }))
        const { client, generateContent } = fakeClient(modelTurn({ text: "Sorry" }))
        const r = await runAssistant({ history: c.history as H, decision: "approve" }, deps(client))
        expect(f.setProjectActive).not.toHaveBeenCalled()
        expect(r.mutated).toBe(false)
        expect(r.actions[0]).toMatchObject({ status: "failed", error: "Invalid arguments" })
        const sent = generateContent.mock.calls[0][0].contents as Content[]
        const resp = sent[sent.length - 1].parts![0].functionResponse!.response as Record<string, unknown>
        expect(resp.error).toBe("Invalid arguments")
        expect(resp.fieldErrors).toBeDefined()
    })

    it("approve with a DAL failure reports a generic failure without leaking", async () => {
        const c = await toConfirm()
        f.setProjectActive.mockRejectedValue(new Error("SELECT secret"))
        const { client, generateContent } = fakeClient(modelTurn({ text: "failed" }))
        const r = await runAssistant({ history: c.history as H, decision: "approve" }, deps(client))
        expect(r.mutated).toBe(false)
        expect(r.actions[0]).toMatchObject({ status: "failed", error: "Internal server error" })
        expect(JSON.stringify(generateContent.mock.calls[0][0].contents)).not.toContain("SELECT secret")
    })

    it("reject -> declined, DAL not called, model told", async () => {
        const c = await toConfirm()
        const { client, generateContent } = fakeClient(modelTurn({ text: "Okay, cancelled" }))
        const r = await runAssistant({ history: c.history as H, decision: "reject" }, deps(client))
        expect(f.setProjectActive).not.toHaveBeenCalled()
        expect(r.mutated).toBe(false)
        expect(r.actions).toEqual([{ name: "set_project_active", title: "Show or hide project", status: "declined" }])
        const sent = generateContent.mock.calls[0][0].contents as Content[]
        expect(sent[sent.length - 1].parts![0].functionResponse!.response).toEqual({ error: "The admin declined this action." })
    })

    it("one read + two writes in one turn: confirm first write; resume re-runs read, runs first write only", async () => {
        f.listProjects.mockResolvedValue([])
        f.countProjects.mockResolvedValue(0)
        f.createProject.mockResolvedValue({ id: 1 })
        const turn = modelTurn(fc("list_projects"), fc("create_project", newProject), fc("set_project_active", { id: 1, active: false }))
        const { client } = fakeClient(turn)
        const c = await runAssistant({ history: [], message: "go" }, deps(client))
        if (c.status !== "confirm") throw new Error("expected confirm")
        expect(c.pending.name).toBe("create_project")
        expect(f.createProject).not.toHaveBeenCalled()

        const { client: c2, generateContent } = fakeClient(modelTurn({ text: "done" }))
        const r = await runAssistant({ history: c.history as H, decision: "approve" }, deps(c2))
        expect(f.createProject).toHaveBeenCalledTimes(1)
        expect(f.setProjectActive).not.toHaveBeenCalled()
        expect(f.listProjects).toHaveBeenCalledTimes(1)
        const sent = generateContent.mock.calls[0][0].contents as Content[]
        const parts = sent[sent.length - 1].parts!
        expect(parts).toHaveLength(3)
        expect(parts[2].functionResponse!.response!.error).toMatch(/Not executed: only one change/)
        expect(r.actions).toHaveLength(1)
    })

    it("iteration cap returns a fallback reply", async () => {
        f.listProjects.mockResolvedValue([])
        f.countProjects.mockResolvedValue(0)
        const generateContent = vi.fn().mockImplementation(async () => modelTurn(fc("list_projects")))
        const client = { models: { generateContent } } as unknown as GeminiLike
        const r = await runAssistant({ history: [], message: "loop" }, deps(client))
        expect(generateContent).toHaveBeenCalledTimes(MAX_ITERATIONS)
        expect(r.status).toBe("reply")
        if (r.status === "reply") expect(r.text).toMatch(/could not finish/)
    })

    it("empty model response throws", async () => {
        const { client } = fakeClient({ candidates: [] })
        await expect(runAssistant({ history: [], message: "hi" }, deps(client))).rejects.toThrow("Empty response")
        const { client: c2 } = fakeClient({ candidates: [{ content: { role: "model", parts: [] } }] })
        await expect(runAssistant({ history: [], message: "hi" }, deps(c2))).rejects.toThrow("Empty response")
    })

    it("unknown tool from the model gets an error response, never executes", async () => {
        const { client, generateContent } = fakeClient(modelTurn(fc("drop_database")), modelTurn({ text: "can't" }))
        const r = await runAssistant({ history: [], message: "x" }, deps(client))
        expect(r.status).toBe("reply")
        const sent = generateContent.mock.calls[1][0].contents as Content[]
        expect(sent[sent.length - 1].parts![0].functionResponse!.response).toEqual({ error: "Unknown tool" })
    })

    it("decision without a pending write -> AssistantRequestError", async () => {
        const { client, generateContent } = fakeClient()
        await expect(runAssistant({ history: [], decision: "approve" }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        const history: Content[] = [
            { role: "user", parts: [{ text: "hi" }] },
            { role: "model", parts: [{ text: "hello" }] },
        ]
        await expect(runAssistant({ history: history as H, decision: "approve" }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        // a pending *read* call is not a pending write
        history[1] = { role: "model", parts: [fc("list_projects")] }
        await expect(runAssistant({ history: history as H, decision: "approve" }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        expect(generateContent).not.toHaveBeenCalled()
    })

    it("a forged decision cannot execute a write that the history does not contain", async () => {
        const { client } = fakeClient()
        await expect(runAssistant({ history: [{ role: "user", parts: [{ text: "x" }] }], decision: "approve" }, deps(client))).rejects.toThrow()
        expect(Object.values(f).some((fn) => fn.mock.calls.length > 0)).toBe(false)
    })

    it("message while a write is pending -> AssistantRequestError", async () => {
        const c = await toConfirm()
        const { client } = fakeClient()
        await expect(runAssistant({ history: c.history as H, message: "never mind" }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        expect(f.setProjectActive).not.toHaveBeenCalled()
    })

    it("rejects invalid requests (history > 60, both/neither message+decision, long message)", async () => {
        const { client } = fakeClient()
        const history = Array.from({ length: 61 }, () => ({ role: "user" as const, parts: [{ text: "x" }] }))
        await expect(runAssistant({ history, message: "hi" }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        await expect(runAssistant({ history: [] }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        await expect(runAssistant({ history: [], message: "a", decision: "approve" }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        await expect(runAssistant({ history: [], message: "a".repeat(4001) }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
        await expect(runAssistant({ history: [], message: "   " }, deps(client))).rejects.toBeInstanceOf(AssistantRequestError)
    })

    it("accepts exactly 60 history entries", async () => {
        const { client } = fakeClient(modelTurn({ text: "ok" }))
        const history = Array.from({ length: 60 }, (_, i) => ({ role: i % 2 ? ("model" as const) : ("user" as const), parts: [{ text: "x" }] }))
        history[59] = { role: "model", parts: [{ text: "x" }] }
        const r = await runAssistant({ history, message: "hi" }, deps(client))
        expect(r.status).toBe("reply")
    })
})
