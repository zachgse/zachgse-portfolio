import { beforeEach, describe, expect, it, vi } from "vitest"
import { makeChain, validCert, validProject } from "../helpers"

const h = vi.hoisted(() => ({
    result: [] as unknown,
    chains: [] as Array<{ calls: Record<string, unknown[][]> }>,
    revalidateTag: vi.fn(),
}))

vi.mock("next/cache", () => ({
    // pass-through: no caching in tests
    unstable_cache: (fn: (...a: unknown[]) => unknown) => fn,
    revalidateTag: h.revalidateTag,
}))

vi.mock("@/db", async () => {
    const schema = await import("@/db/schema")
    const make = () => {
        const { chain, calls } = makeChain(h.result)
        h.chains.push({ calls })
        return chain
    }
    return {
        ...schema,
        db: { select: vi.fn(make), insert: vi.fn(make), update: vi.fn(make) },
    }
})

import { db } from "@/db"
import * as q from "@/db/queries"
import { CERTIFICATIONS_TAG, PROJECTS_TAG } from "@/db/queries"

const dbm = db as unknown as Record<"select" | "insert" | "update", ReturnType<typeof vi.fn>>
const lastCalls = () => h.chains[h.chains.length - 1].calls
const anyCall = (name: string) => h.chains.flatMap((c) => c.calls[name] ?? [])

const row = { id: 1, name: "n", is_active: true }
let errSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
    h.result = []
    h.chains.length = 0
    h.revalidateTag.mockReset()
    errSpy = vi.spyOn(console, "error").mockImplementation(() => {})
})

const pgErr = (code: string, constraint_name?: string) => Object.assign(new Error("pg"), { code, constraint_name })

describe.each([
    {
        label: "projects",
        tag: PROJECTS_TAG,
        list: q.listProjects,
        count: q.countProjects,
        getById: q.getProjectById,
        create: q.createProject,
        update: q.updateProject,
        setActive: q.setProjectActive,
        valid: validProject,
        patch: { name: "x" },
    },
    {
        label: "certifications",
        tag: CERTIFICATIONS_TAG,
        list: q.listCertifications,
        count: q.countCertifications,
        getById: q.getCertificationById,
        create: q.createCertification,
        update: q.updateCertification,
        setActive: q.setCertificationActive,
        valid: validCert,
        patch: { title: "x" },
    },
])("DAL $label", ({ tag, list, count, getById, create, update, setActive, valid, patch }) => {
    describe("reads", () => {
        it("rejects bad limit/offset with ValidationError, no query", async () => {
            for (const bad of [{ limit: 0 }, { limit: 101 }, { limit: 1.5 }, { limit: NaN }, { offset: -1 }, { offset: 1.2 }, { includeInactive: "yes" as unknown as boolean }]) {
                await expect(list(bad)).rejects.toBeInstanceOf(q.ValidationError)
            }
            expect(dbm.select).not.toHaveBeenCalled()
        })
        it("getById rejects bad ids without querying", async () => {
            for (const bad of [0, -1, 1.5, NaN, "1", null, 2 ** 60]) {
                await expect(getById(bad as number)).rejects.toBeInstanceOf(q.ValidationError)
            }
            expect(dbm.select).not.toHaveBeenCalled()
        })
        it("getById returns row / null", async () => {
            h.result = [row]
            expect(await getById(1)).toEqual(row)
            h.result = []
            expect(await getById(1)).toBeNull()
        })
        it("public list filters is_active, includeInactive does not", async () => {
            h.result = [row]
            await list()
            expect(anyCall("where")[0][0]).toBeDefined()
            h.chains.length = 0
            await list({ includeInactive: true })
            expect(anyCall("where")[0][0]).toBeUndefined()
        })
        it("list applies limit/offset", async () => {
            await list({ includeInactive: true, limit: 5, offset: 10 })
            expect(anyCall("limit")[0]).toEqual([5])
            expect(anyCall("offset")[0]).toEqual([10])
        })
        it("offset without limit sets a safe limit", async () => {
            await list({ includeInactive: true, offset: 3 })
            expect(anyCall("limit")).toHaveLength(1)
            expect(anyCall("offset")[0]).toEqual([3])
        })
        it("count: public filters, includeInactive does not; coerces to number", async () => {
            h.result = [{ value: "7" }]
            expect(await count()).toBe(7)
            expect(anyCall("where")[0][0]).toBeDefined()
            h.chains.length = 0
            expect(await count({ includeInactive: true })).toBe(7)
            expect(anyCall("where")[0][0]).toBeUndefined()
            h.result = []
            expect(await count()).toBe(0)
        })
        it("DB failure -> DatabaseError and console.error", async () => {
            h.result = new Error("connection refused secret-host")
            const e = await list({ includeInactive: true }).catch((x) => x)
            expect(e).toBeInstanceOf(q.DatabaseError)
            expect(e.message).not.toMatch(/secret-host/)
            expect(errSpy).toHaveBeenCalled()
        })
    })

    describe("create", () => {
        it("validates (ValidationError, no insert, no revalidate)", async () => {
            await expect(create({})).rejects.toBeInstanceOf(q.ValidationError)
            expect(dbm.insert).not.toHaveBeenCalled()
            expect(h.revalidateTag).not.toHaveBeenCalled()
        })
        it("inserts parsed values (defaults applied) and revalidates with expire:0", async () => {
            h.result = [row]
            expect(await create({ ...valid, id: 99 })).toEqual(row)
            const values = anyCall("values")[0][0] as Record<string, unknown>
            expect(values.is_active).toBe(true)
            expect(values).not.toHaveProperty("id")
            expect(h.revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
        })
        it("no returned row -> DatabaseError, no revalidate", async () => {
            h.result = []
            await expect(create(valid)).rejects.toBeInstanceOf(q.DatabaseError)
            expect(h.revalidateTag).not.toHaveBeenCalled()
        })
        it("failed write does not revalidate", async () => {
            h.result = new Error("boom")
            await expect(create(valid)).rejects.toBeInstanceOf(q.DatabaseError)
            expect(h.revalidateTag).not.toHaveBeenCalled()
        })
        it("revalidateTag throwing does not fail the write", async () => {
            h.result = [row]
            h.revalidateTag.mockImplementation(() => {
                throw new Error("outside request scope")
            })
            await expect(create(valid)).resolves.toEqual(row)
        })
    })

    describe("update", () => {
        it("empty patch -> ValidationError, no query", async () => {
            await expect(update(1, {})).rejects.toBeInstanceOf(q.ValidationError)
            await expect(update(1, { id: 5 })).rejects.toBeInstanceOf(q.ValidationError)
            expect(dbm.update).not.toHaveBeenCalled()
        })
        it("bad id -> ValidationError", async () => {
            for (const bad of [0, -3, 1.5, NaN]) await expect(update(bad, patch)).rejects.toBeInstanceOf(q.ValidationError)
            expect(dbm.update).not.toHaveBeenCalled()
        })
        it("sends ONLY provided fields to .set() (no default resets)", async () => {
            h.result = [row]
            await update(1, patch)
            const set = anyCall("set")[0][0] as Record<string, unknown>
            expect(set).toEqual(patch)
            for (const k of ["tags", "images", "is_active"]) expect(set).not.toHaveProperty(k)
            expect(h.revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
        })
        it("unknown row -> NotFoundError, no revalidate", async () => {
            h.result = []
            await expect(update(1, patch)).rejects.toBeInstanceOf(q.NotFoundError)
            expect(h.revalidateTag).not.toHaveBeenCalled()
        })
        it("invalid field -> ValidationError", async () => {
            await expect(update(1, { developed_at: "2025-02-30", achieved_at: "2025-02-30" })).rejects.toBeInstanceOf(q.ValidationError)
        })
    })

    describe("setActive", () => {
        it("sets only is_active and revalidates", async () => {
            h.result = [{ ...row, is_active: false }]
            await setActive(3, false)
            expect(anyCall("set")[0][0]).toEqual({ is_active: false })
            expect(h.revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
        })
        it("validates id and boolean", async () => {
            await expect(setActive(0, true)).rejects.toBeInstanceOf(q.ValidationError)
            await expect(setActive(1, "true" as unknown as boolean)).rejects.toBeInstanceOf(q.ValidationError)
        })
        it("missing row -> NotFoundError", async () => {
            h.result = []
            await expect(setActive(1, true)).rejects.toBeInstanceOf(q.NotFoundError)
            expect(h.revalidateTag).not.toHaveBeenCalled()
        })
    })

    it("lastCalls helper sanity", async () => {
        h.result = [row]
        await getById(1)
        expect(lastCalls().limit).toBeDefined()
    })
})

describe("projects specifics", () => {
    it("malformed slug -> null without querying", async () => {
        for (const s of ["Bad Slug", "a/b", "", "-a", "a".repeat(101), "../etc", "A"]) {
            expect(await q.getProjectBySlug(s)).toBeNull()
            expect(await q.getProjectBySlug(s, { includeInactive: true })).toBeNull()
        }
        expect(await q.getProjectBySlug(undefined as unknown as string)).toBeNull()
        expect(dbm.select).not.toHaveBeenCalled()
    })
    it("valid slug queries; public filters active, includeInactive does not", async () => {
        h.result = [row]
        expect(await q.getProjectBySlug("my-project")).toEqual(row)
        const publicWhere = anyCall("where")[0][0]
        h.chains.length = 0
        await q.getProjectBySlug("my-project", { includeInactive: true })
        const adminWhere = anyCall("where")[0][0]
        // the public predicate is an AND of two conditions, the admin one a single eq
        expect(JSON.stringify(publicWhere, (k, v) => (k === "table" || k === "columns" ? undefined : v)).length).toBeGreaterThan(
            JSON.stringify(adminWhere, (k, v) => (k === "table" || k === "columns" ? undefined : v)).length,
        )
    })
    it("unknown slug -> null", async () => {
        h.result = []
        expect(await q.getProjectBySlug("nope")).toBeNull()
    })
    it("23505 on projects_slug_unique -> ConflictError (direct)", async () => {
        h.result = pgErr("23505", "projects_slug_unique")
        const e = await q.createProject(validProject).catch((x) => x)
        expect(e).toBeInstanceOf(q.ConflictError)
        expect(e.field).toBe("slug")
        expect(errSpy).not.toHaveBeenCalled()
    })
    it("23505 wrapped in cause -> ConflictError (also on update)", async () => {
        h.result = Object.assign(new Error("Failed query"), { cause: pgErr("23505", "projects_slug_unique") })
        await expect(q.createProject(validProject)).rejects.toBeInstanceOf(q.ConflictError)
        await expect(q.updateProject(1, { slug: "other" })).rejects.toBeInstanceOf(q.ConflictError)
        expect(h.revalidateTag).not.toHaveBeenCalled()
    })
    it("23505 on another constraint -> DatabaseError", async () => {
        h.result = pgErr("23505", "something_else")
        await expect(q.createProject(validProject)).rejects.toBeInstanceOf(q.DatabaseError)
        expect(errSpy).toHaveBeenCalled()
    })
    it("other pg error code -> DatabaseError", async () => {
        h.result = pgErr("23502", "projects_slug_unique")
        await expect(q.createProject(validProject)).rejects.toBeInstanceOf(q.DatabaseError)
    })
})
