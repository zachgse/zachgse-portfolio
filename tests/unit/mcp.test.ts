import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    auth: vi.fn(),
    fns: {} as Record<string, ReturnType<typeof import("vitest").vi.fn>>,
}))

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }))
vi.mock("@/lib/auth", () => ({ authorizeApiRequest: h.auth }))
vi.mock("@/db/queries", async () => {
    const errors = await import("@/db/queries/errors")
    const names = [
        "listProjects", "countProjects", "createProject", "getProjectById", "getProjectBySlug", "updateProject", "setProjectActive",
        "listCertifications", "countCertifications", "createCertification", "getCertificationById", "updateCertification", "setCertificationActive",
        "listSkills", "createSkill", "listExpertise", "getExpertiseById", "updateExpertise", "getProfile", "upsertProfile",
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

import { z } from "zod"
import { DELETE, GET, POST } from "@/app/api/mcp/route"
import { ConflictError, DatabaseError, NotFoundError, ValidationError } from "@/db/queries/errors"

const f = h.fns
const URL_ = "http://localhost:3000/api/mcp"
const HEADERS = { "content-type": "application/json", accept: "application/json, text/event-stream" }

const rpc = (method: string, params?: unknown, id = 1) => ({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) })
const post = (body: unknown, headers: Record<string, string> = {}, raw = false) =>
    POST(new Request(URL_, { method: "POST", headers: { ...HEADERS, ...headers }, body: raw ? (body as string) : JSON.stringify(body) }))
const call = async (name: string, args: Record<string, unknown> = {}) => {
    const res = await post(rpc("tools/call", { name, arguments: args }))
    expect(res.status).toBe(200)
    return (await res.json()).result as { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, unknown> }
}
const asToken = () => h.auth.mockResolvedValue({ ok: true, via: "token" })

beforeEach(() => {
    h.auth.mockReset()
    for (const fn of Object.values(f)) fn.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
    asToken()
})

describe("transport guards", () => {
    it("no auth -> 401", async () => {
        h.auth.mockResolvedValue({ ok: false })
        const res = await post(rpc("tools/list"))
        expect(res.status).toBe(401)
        expect(res.headers.get("www-authenticate")).toBe("Bearer")
    })
    it("session-only -> 401", async () => {
        h.auth.mockResolvedValue({ ok: true, via: "session" })
        const res = await post(rpc("tools/list"))
        expect(res.status).toBe(401)
    })
    it("foreign Origin -> 403; matching Origin ok; none ok", async () => {
        expect((await post(rpc("tools/list"), { origin: "https://evil.example" })).status).toBe(403)
        expect((await post(rpc("tools/list"), { origin: "not a url" })).status).toBe(403)
        expect((await post(rpc("tools/list"), { origin: "http://localhost:3000" })).status).toBe(200)
        expect((await post(rpc("tools/list"))).status).toBe(200)
    })
    it("> 1 MB -> 413 (content-length and streamed)", async () => {
        const res = await post(rpc("tools/list"), { "content-length": String(2 * 1024 * 1024) })
        expect(res.status).toBe(413)
        const chunk = new TextEncoder().encode("a".repeat(256 * 1024))
        let n = 0
        const stream = new ReadableStream<Uint8Array>({
            pull(c) {
                if (n++ < 6) c.enqueue(chunk)
                else c.close()
            },
        })
        const r2 = await POST(
            // @ts-expect-error duplex is needed for streamed bodies in node
            new Request(URL_, { method: "POST", headers: HEADERS, body: stream, duplex: "half" }),
        )
        expect(r2.status).toBe(413)
    })
    it("malformed JSON -> 400", async () => {
        expect((await post("{nope", {}, true)).status).toBe(400)
    })
    it("GET / DELETE -> 405 with Allow: POST", async () => {
        for (const fn of [GET, DELETE]) {
            const res = await fn()
            expect(res.status).toBe(405)
            expect(res.headers.get("allow")).toBe("POST")
        }
    })
    it("responses are no-store", async () => {
        expect((await post(rpc("tools/list"))).headers.get("cache-control")).toBe("no-store")
    })
})

describe("protocol", () => {
    it("initialize works", async () => {
        const res = await post(
            rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "t", version: "1" } }),
        )
        expect(res.status).toBe(200)
        const body = await res.json()
        expect(body.result.serverInfo.name).toBe("zachgse-portfolio")
    })
    it("tools/list returns the 16 tools", async () => {
        const res = await post(rpc("tools/list"))
        const tools = (await res.json()).result.tools as { name: string }[]
        expect(tools.map((t) => t.name).sort()).toEqual(
            [
                "create_certification", "create_project", "get_certification", "get_project", "list_certifications",
                "list_projects", "set_certification_active", "set_project_active", "update_certification", "update_project",
                "list_skills", "create_skill", "list_expertise", "update_expertise", "get_profile", "update_profile_bio",
            ].sort(),
        )
    })
    it("no delete tool exists", async () => {
        const tools = (await (await post(rpc("tools/list"))).json()).result.tools as { name: string }[]
        expect(tools.some((t) => /delete|remove/i.test(t.name))).toBe(false)
    })
})

describe("tools", () => {
    it("get_project rejects both / neither id and slug", async () => {
        for (const args of [{}, { id: 1, slug: "a" }]) {
            const r = await call("get_project", args)
            expect(r.isError).toBe(true)
            expect(r.content[0].text).toMatch(/exactly one/)
        }
        expect(f.getProjectById).not.toHaveBeenCalled()
        expect(f.getProjectBySlug).not.toHaveBeenCalled()
    })
    it("get_project by id / slug (slug includes inactive)", async () => {
        f.getProjectById.mockResolvedValue({ id: 3 })
        f.getProjectBySlug.mockResolvedValue({ id: 4 })
        expect((await call("get_project", { id: 3 })).structuredContent).toEqual({ project: { id: 3 } })
        expect((await call("get_project", { slug: "x" })).structuredContent).toEqual({ project: { id: 4 } })
        expect(f.getProjectBySlug).toHaveBeenCalledWith("x", { includeInactive: true })
    })
    it("get_project not found -> isError", async () => {
        f.getProjectById.mockResolvedValue(null)
        const r = await call("get_project", { id: 9 })
        expect(r.isError).toBe(true)
    })
    it("invalid input (bad id) rejected by schema", async () => {
        const res = await post(rpc("tools/call", { name: "get_certification", arguments: { id: -1 } }))
        const body = await res.json()
        const isErr = body.error || body.result?.isError
        expect(isErr).toBeTruthy()
        expect(f.getCertificationById).not.toHaveBeenCalled()
    })
    it("list defaults includeInactive=true", async () => {
        f.listProjects.mockResolvedValue([{ id: 1 }])
        f.countProjects.mockResolvedValue(1)
        const r = await call("list_projects")
        expect(r.structuredContent).toEqual({ items: [{ id: 1 }], total: 1 })
        expect(f.listProjects).toHaveBeenCalledWith({ includeInactive: true, limit: undefined, offset: undefined })
        expect(f.countProjects).toHaveBeenCalledWith({ includeInactive: true })
        f.listCertifications.mockResolvedValue([])
        f.countCertifications.mockResolvedValue(0)
        await call("list_certifications", { includeInactive: false, limit: 3 })
        expect(f.listCertifications).toHaveBeenCalledWith({ includeInactive: false, limit: 3, offset: undefined })
    })
    it("create / set_active delegate to the DAL", async () => {
        f.createProject.mockResolvedValue({ id: 1 })
        const args = { name: "n", slug: "s", description: "d", developed_at: "2025-01-01", tags: [], images: [], is_active: true }
        await call("create_project", args)
        expect(f.createProject).toHaveBeenCalledWith(expect.objectContaining({ slug: "s" }))
        f.setProjectActive.mockResolvedValue({ id: 2, is_active: false })
        await call("set_project_active", { id: 2, active: false })
        expect(f.setProjectActive).toHaveBeenCalledWith(2, false)
    })
    it("update_project fills tags/images/is_active from current row, so nothing resets", async () => {
        f.getProjectById.mockResolvedValue({ id: 1, tags: [{ tag: "a" }], images: [{ url: "https://x.com/i.png" }], is_active: false })
        f.updateProject.mockResolvedValue({ id: 1 })
        await call("update_project", { id: 1, name: "new" })
        expect(f.updateProject).toHaveBeenCalledWith(1, {
            name: "new",
            tags: [{ tag: "a" }],
            images: [{ url: "https://x.com/i.png" }],
            is_active: false,
        })
    })
    it("update_project on missing row -> isError and no write", async () => {
        f.getProjectById.mockResolvedValue(null)
        const r = await call("update_project", { id: 1, name: "n" })
        expect(r.isError).toBe(true)
        expect(f.updateProject).not.toHaveBeenCalled()
    })

    describe("DAL error mapping", () => {
        const run = (err: unknown) => {
            f.createProject.mockRejectedValue(err)
            return call("create_project", { name: "n", slug: "s", description: "d", developed_at: "2025-01-01", tags: [], images: [], is_active: true })
        }
        it("ValidationError", async () => {
            const e = z.object({ a: z.string() }).safeParse({})
            if (e.success) throw new Error()
            const r = await run(new ValidationError(e.error))
            expect(r.isError).toBe(true)
            expect(JSON.parse(r.content[0].text).fieldErrors.a).toBeDefined()
        })
        it("NotFoundError / ConflictError", async () => {
            expect((await run(new NotFoundError("Project"))).isError).toBe(true)
            const r = await run(new ConflictError("dup", "slug"))
            expect(r.isError).toBe(true)
            expect(JSON.parse(r.content[0].text).fieldErrors).toEqual({ slug: ["dup"] })
        })
        it("DatabaseError and unknown errors -> generic message only", async () => {
            for (const err of [new DatabaseError("pw=hunter2"), new Error("SELECT * FROM secrets")]) {
                const r = await run(err)
                expect(r.isError).toBe(true)
                expect(JSON.parse(r.content[0].text)).toEqual({ error: "Internal server error" })
                expect(r.content[0].text).not.toMatch(/hunter2|SELECT/)
            }
        })
    })
})
