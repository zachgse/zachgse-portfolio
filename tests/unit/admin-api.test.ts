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
        "listProjects", "countProjects", "createProject", "getProjectById", "updateProject", "setProjectActive",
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

import { z } from "zod"
import * as projectsRoute from "@/app/api/admin/projects/route"
import * as projectRoute from "@/app/api/admin/projects/[id]/route"
import * as certsRoute from "@/app/api/admin/certifications/route"
import * as certRoute from "@/app/api/admin/certifications/[id]/route"
import { ConflictError, DatabaseError, NotFoundError, ValidationError } from "@/db/queries/errors"

const URL_BASE = "http://localhost:3000"
const f = h.fns
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })
const jsonReq = (path: string, method: string, body?: unknown, headers: Record<string, string> = {}) =>
    new Request(URL_BASE + path, {
        method,
        headers: { "content-type": "application/json", ...headers },
        body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    })

const asToken = () => h.auth.mockResolvedValue({ ok: true, via: "token" })
const asSession = () => h.auth.mockResolvedValue({ ok: true, via: "session" })

const zerr = () => {
    const r = z.object({ name: z.string() }).safeParse({})
    if (r.success) throw new Error("x")
    return new ValidationError(r.error)
}

beforeEach(() => {
    h.auth.mockReset()
    for (const fn of Object.values(f)) fn.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
    asToken()
})

describe("auth", () => {
    it("401 + WWW-Authenticate when unauthenticated", async () => {
        h.auth.mockResolvedValue({ ok: false })
        for (const res of [
            await projectsRoute.GET(new Request(URL_BASE + "/api/admin/projects")),
            await projectsRoute.POST(jsonReq("/api/admin/projects", "POST", {})),
            await projectRoute.GET(new Request(URL_BASE), ctx("1")),
            await projectRoute.PATCH(jsonReq("/x", "PATCH", {}), ctx("1")),
            await certsRoute.GET(new Request(URL_BASE)),
            await certRoute.PATCH(jsonReq("/x", "PATCH", {}), ctx("1")),
        ]) {
            expect(res.status).toBe(401)
            expect(res.headers.get("www-authenticate")).toBe("Bearer")
            expect(res.headers.get("cache-control")).toBe("no-store")
            expect(await res.json()).toEqual({ error: "Unauthorized" })
        }
        for (const fn of Object.values(f)) expect(fn).not.toHaveBeenCalled()
    })
})

describe("CSRF (session mutations)", () => {
    beforeEach(() => {
        asSession()
        f.createProject.mockResolvedValue({ id: 1 })
        f.updateProject.mockResolvedValue({ id: 1 })
    })
    it("POST without Origin -> 403", async () => {
        const res = await projectsRoute.POST(jsonReq("/api/admin/projects", "POST", {}))
        expect(res.status).toBe(403)
        expect(f.createProject).not.toHaveBeenCalled()
    })
    it("POST with foreign Origin -> 403 (also PATCH)", async () => {
        const o = { origin: "https://evil.example", host: "localhost:3000" }
        expect((await projectsRoute.POST(jsonReq("/api/admin/projects", "POST", {}, o))).status).toBe(403)
        expect((await projectRoute.PATCH(jsonReq("/x", "PATCH", { name: "a" }, o), ctx("1"))).status).toBe(403)
        expect((await certsRoute.POST(jsonReq("/x", "POST", {}, o))).status).toBe(403)
        expect(f.createProject).not.toHaveBeenCalled()
        expect(f.updateProject).not.toHaveBeenCalled()
    })
    it("malformed Origin -> 403", async () => {
        const res = await projectsRoute.POST(jsonReq("/api/admin/projects", "POST", {}, { origin: "not a url" }))
        expect(res.status).toBe(403)
    })
    it("matching Origin -> ok", async () => {
        const res = await projectsRoute.POST(jsonReq("/api/admin/projects", "POST", { name: "x" }, { origin: URL_BASE }))
        expect(res.status).toBe(201)
    })
    it("session GET needs no Origin", async () => {
        f.listProjects.mockResolvedValue([])
        f.countProjects.mockResolvedValue(0)
        expect((await projectsRoute.GET(new Request(URL_BASE))).status).toBe(200)
    })
    it("token POST without Origin -> ok", async () => {
        asToken()
        const res = await projectsRoute.POST(jsonReq("/api/admin/projects", "POST", { name: "x" }))
        expect(res.status).toBe(201)
    })
})

describe("body handling", () => {
    it("415 for wrong content-type", async () => {
        const res = await projectsRoute.POST(
            new Request(URL_BASE, { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" }),
        )
        expect(res.status).toBe(415)
        const none = await projectsRoute.POST(new Request(URL_BASE, { method: "POST", body: "{}" }))
        expect([415]).toContain(none.status)
    })
    it("accepts content-type with charset", async () => {
        f.createProject.mockResolvedValue({ id: 1 })
        const res = await projectsRoute.POST(jsonReq("/x", "POST", {}, { "content-type": "application/json; charset=utf-8" }))
        expect(res.status).toBe(201)
    })
    it("413 via Content-Length", async () => {
        const res = await projectsRoute.POST(jsonReq("/x", "POST", "{}", { "content-length": String(200 * 1024) }))
        expect(res.status).toBe(413)
        expect(f.createProject).not.toHaveBeenCalled()
    })
    it("413 via streamed body without Content-Length", async () => {
        const chunk = new TextEncoder().encode("a".repeat(40 * 1024))
        let sent = 0
        const stream = new ReadableStream<Uint8Array>({
            pull(c) {
                if (sent++ < 5) c.enqueue(chunk)
                else c.close()
            },
        })
        const req = new Request(URL_BASE, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: stream,
            // @ts-expect-error node fetch requires duplex for streams
            duplex: "half",
        })
        expect(req.headers.get("content-length")).toBeNull()
        const res = await projectsRoute.POST(req)
        expect(res.status).toBe(413)
    })
    it("400 for malformed JSON and invalid UTF-8", async () => {
        expect((await projectsRoute.POST(jsonReq("/x", "POST", "{not json"))).status).toBe(400)
        expect((await projectsRoute.POST(jsonReq("/x", "POST", ""))).status).toBe(400)
        const bad = new Request(URL_BASE, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]),
        })
        expect((await projectsRoute.POST(bad)).status).toBe(400)
    })
})

describe("[id] parsing", () => {
    it.each(["0", "-1", "1.5", "abc", "99999999999999999999", "", "01", " 1", "1e3", "0x10"])("%j -> 400", async (id) => {
        for (const res of [
            await projectRoute.GET(new Request(URL_BASE), ctx(id)),
            await projectRoute.PATCH(jsonReq("/x", "PATCH", { is_active: false }), ctx(id)),
            await certRoute.GET(new Request(URL_BASE), ctx(id)),
            await certRoute.PATCH(jsonReq("/x", "PATCH", { is_active: false }), ctx(id)),
        ]) {
            expect(res.status).toBe(400)
            expect(await res.json()).toEqual({ error: "Invalid id" })
        }
        expect(f.getProjectById).not.toHaveBeenCalled()
        expect(f.setProjectActive).not.toHaveBeenCalled()
    })
    it("valid id passes number to DAL", async () => {
        f.getProjectById.mockResolvedValue({ id: 42 })
        const res = await projectRoute.GET(new Request(URL_BASE), ctx("42"))
        expect(res.status).toBe(200)
        expect(f.getProjectById).toHaveBeenCalledWith(42)
        expect(await res.json()).toEqual({ data: { id: 42 } })
    })
    it("GET unknown id -> 404", async () => {
        f.getProjectById.mockResolvedValue(null)
        f.getCertificationById.mockResolvedValue(null)
        expect((await projectRoute.GET(new Request(URL_BASE), ctx("5"))).status).toBe(404)
        expect((await certRoute.GET(new Request(URL_BASE), ctx("5"))).status).toBe(404)
    })
})

describe("PATCH routing", () => {
    it("{is_active:false} -> setProjectActive", async () => {
        f.setProjectActive.mockResolvedValue({ id: 1, is_active: false })
        const res = await projectRoute.PATCH(jsonReq("/x", "PATCH", { is_active: false }), ctx("1"))
        expect(res.status).toBe(200)
        expect(f.setProjectActive).toHaveBeenCalledWith(1, false)
        expect(f.updateProject).not.toHaveBeenCalled()
    })
    it("more fields -> updateProject", async () => {
        f.updateProject.mockResolvedValue({ id: 1 })
        const body = { is_active: false, name: "x" }
        await projectRoute.PATCH(jsonReq("/x", "PATCH", body), ctx("1"))
        expect(f.updateProject).toHaveBeenCalledWith(1, body)
        expect(f.setProjectActive).not.toHaveBeenCalled()
    })
    it("non-boolean is_active / arrays / null go to update (DAL validates)", async () => {
        f.updateProject.mockResolvedValue({ id: 1 })
        for (const body of [{ is_active: "false" }, [], null]) {
            await projectRoute.PATCH(jsonReq("/x", "PATCH", body), ctx("1"))
        }
        expect(f.updateProject).toHaveBeenCalledTimes(3)
        expect(f.setProjectActive).not.toHaveBeenCalled()
    })
    it("certifications mirror projects", async () => {
        f.setCertificationActive.mockResolvedValue({ id: 1 })
        f.updateCertification.mockResolvedValue({ id: 1 })
        await certRoute.PATCH(jsonReq("/x", "PATCH", { is_active: true }), ctx("1"))
        expect(f.setCertificationActive).toHaveBeenCalledWith(1, true)
        await certRoute.PATCH(jsonReq("/x", "PATCH", { title: "t" }), ctx("1"))
        expect(f.updateCertification).toHaveBeenCalledWith(1, { title: "t" })
    })
})

describe("list", () => {
    beforeEach(() => {
        f.listProjects.mockResolvedValue([{ id: 1 }])
        f.countProjects.mockResolvedValue(1)
    })
    it("defaults includeInactive=true", async () => {
        const res = await projectsRoute.GET(new Request(URL_BASE + "/api/admin/projects"))
        expect(await res.json()).toEqual({ data: [{ id: 1 }], total: 1 })
        expect(f.listProjects).toHaveBeenCalledWith({ includeInactive: true, limit: undefined, offset: undefined })
        expect(f.countProjects).toHaveBeenCalledWith({ includeInactive: true })
    })
    it("parses limit/offset/includeInactive=false", async () => {
        await projectsRoute.GET(new Request(URL_BASE + "/x?limit=5&offset=2&includeInactive=false"))
        expect(f.listProjects).toHaveBeenCalledWith({ includeInactive: false, limit: 5, offset: 2 })
    })
    it("invalid params are passed through so the DAL rejects them", async () => {
        await projectsRoute.GET(new Request(URL_BASE + "/x?limit=abc&offset=-1&includeInactive=maybe"))
        const arg = f.listProjects.mock.calls[0][0]
        expect(Number.isNaN(arg.limit)).toBe(true)
        expect(Number.isNaN(arg.offset)).toBe(true)
        expect(arg.includeInactive).toBe("maybe")
    })
})

describe("error mapping", () => {
    const hit = async (err: unknown) => {
        f.createProject.mockRejectedValue(err)
        const res = await projectsRoute.POST(jsonReq("/x", "POST", {}))
        return { res, body: await res.json() }
    }
    it("ValidationError -> 400 with fieldErrors", async () => {
        const { res, body } = await hit(zerr())
        expect(res.status).toBe(400)
        expect(body.error).toBe("Validation failed")
        expect(body.fieldErrors.name).toBeDefined()
    })
    it("NotFoundError -> 404", async () => {
        const { res, body } = await hit(new NotFoundError("Project"))
        expect(res.status).toBe(404)
        expect(body).toEqual({ error: "Project not found" })
    })
    it("ConflictError -> 409 with field", async () => {
        const { res, body } = await hit(new ConflictError("dup", "slug"))
        expect(res.status).toBe(409)
        expect(body.fieldErrors).toEqual({ slug: ["dup"] })
    })
    it("DatabaseError -> 500 generic", async () => {
        const { res, body } = await hit(new DatabaseError("password=hunter2 host=db.internal"))
        expect(res.status).toBe(500)
        expect(body).toEqual({ error: "Internal server error" })
    })
    it("unknown error -> 500 generic, no leak, logged", async () => {
        const { res, body } = await hit(new Error("SELECT secret FROM users"))
        expect(res.status).toBe(500)
        expect(JSON.stringify(body)).not.toMatch(/SELECT|secret/)
        expect(console.error).toHaveBeenCalled()
    })
    it("every response is no-store", async () => {
        for (const e of [zerr(), new NotFoundError("x"), new ConflictError("c"), new DatabaseError(), new Error("z")]) {
            expect((await hit(e)).res.headers.get("cache-control")).toBe("no-store")
        }
        f.createProject.mockResolvedValue({ id: 1 })
        const ok = await projectsRoute.POST(jsonReq("/x", "POST", {}))
        expect(ok.headers.get("cache-control")).toBe("no-store")
    })
})
