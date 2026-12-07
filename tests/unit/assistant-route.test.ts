import { beforeEach, describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"

const h = vi.hoisted(() => ({
    getAdmin: vi.fn(),
    authorizeApiRequest: vi.fn(),
    run: vi.fn(),
}))

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }))
vi.mock("@/lib/auth", () => ({ getAdmin: h.getAdmin, authorizeApiRequest: h.authorizeApiRequest }))
vi.mock("@/db/queries", async () => {
    const errors = await import("@/db/queries/errors")
    return { ...errors }
})
vi.mock("@/lib/assistant", async (orig) => ({ ...(await orig<typeof import("@/lib/assistant")>()), runAssistant: h.run }))

import { POST } from "@/app/api/admin/assistant/route"
import { AssistantRequestError } from "@/lib/assistant"

const URL_ = "http://localhost:3000/api/admin/assistant"
const ok = { "content-type": "application/json", origin: "http://localhost:3000" }
const post = (body: unknown, headers: Record<string, string> = ok) =>
    POST(new Request(URL_, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }))

beforeEach(() => {
    h.getAdmin.mockReset().mockResolvedValue({ id: "admin" })
    h.authorizeApiRequest.mockReset().mockResolvedValue({ ok: true, via: "token" })
    h.run.mockReset().mockResolvedValue({ status: "reply", history: [], text: "hi", mutated: false, actions: [] })
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("assistant route", () => {
    it("401 without an admin session, and runs nothing", async () => {
        h.getAdmin.mockResolvedValue(null)
        const res = await post({ message: "hi" })
        expect(res.status).toBe(401)
        expect(h.run).not.toHaveBeenCalled()
    })
    it("Bearer token alone is not accepted", async () => {
        h.getAdmin.mockResolvedValue(null)
        const res = await post({ message: "hi" }, { ...ok, authorization: "Bearer secret" })
        expect(res.status).toBe(401)
        expect(h.authorizeApiRequest).not.toHaveBeenCalled()
        expect(h.run).not.toHaveBeenCalled()
    })
    it("403 for cross-origin, missing or malformed Origin", async () => {
        for (const origin of ["https://evil.example", "not a url"]) {
            expect((await post({ message: "hi" }, { ...ok, origin })).status).toBe(403)
        }
        expect((await post({ message: "hi" }, { "content-type": "application/json" })).status).toBe(403)
        expect(h.run).not.toHaveBeenCalled()
    })
    it("415 for non-JSON content type", async () => {
        expect((await post("x", { origin: ok.origin, "content-type": "text/plain" })).status).toBe(415)
    })
    it("413 when too large (declared and actual)", async () => {
        expect((await post({ message: "hi" }, { ...ok, "content-length": String(2 * 1024 * 1024) })).status).toBe(413)
        expect((await post("a".repeat(1024 * 1024 + 10))).status).toBe(413)
        expect(h.run).not.toHaveBeenCalled()
    })
    it("400 for malformed JSON and for AssistantRequestError", async () => {
        expect((await post("{nope")).status).toBe(400)
        h.run.mockRejectedValue(new AssistantRequestError("No pending action to decide on"))
        const res = await post({ decision: "approve" })
        expect(res.status).toBe(400)
        expect(await res.json()).toEqual({ error: "No pending action to decide on" })
    })
    it("200 happy path passes the body through", async () => {
        const res = await post({ history: [], message: "hello" })
        expect(res.status).toBe(200)
        expect((await res.json()).text).toBe("hi")
        expect(h.run).toHaveBeenCalledWith({ history: [], message: "hello" })
    })
    it("500 is generic and does not leak error text", async () => {
        h.run.mockRejectedValue(new Error("GOOGLE key abc123 SELECT * FROM x"))
        const res = await post({ message: "hi" })
        expect(res.status).toBe(500)
        const text = await res.text()
        expect(JSON.parse(text)).toEqual({ error: "The assistant is unavailable. Please try again." })
        expect(text).not.toMatch(/abc123|SELECT/)
    })
    it("all responses are no-store", async () => {
        h.getAdmin.mockResolvedValueOnce(null)
        expect((await post({})).headers.get("cache-control")).toBe("no-store")
        expect((await post({ message: "hi" })).headers.get("cache-control")).toBe("no-store")
        h.run.mockRejectedValue(new Error("x"))
        expect((await post({ message: "hi" })).headers.get("cache-control")).toBe("no-store")
    })
})

describe("client bundle safety", () => {
    it("AssistantChat only has type imports from server modules", () => {
        const src = readFileSync(join(process.cwd(), "components/admin/AssistantChat.tsx"), "utf8")
        const imports = [...src.matchAll(/^import\s+(type\s+)?[^;]*?from\s+["']([^"']+)["']/gm)]
        const bad = imports.filter(([, isType, from]) => !isType && /^@\/(lib\/assistant|lib\/admin-tools|db)/.test(from))
        expect(bad.map((m) => m[0])).toEqual([])
        expect(src).toMatch(/^"use client"/)
        expect(src).toMatch(/import type [^;]*from "@\/lib\/assistant"/)
    })
})
