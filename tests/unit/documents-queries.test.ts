import { beforeEach, describe, expect, it, vi } from "vitest"
import { PgDialect } from "drizzle-orm/pg-core"
import type { SQL } from "drizzle-orm"

const h = vi.hoisted(() => ({
    events: [] as string[],
    existing: [] as unknown[],
    executed: [] as unknown[],
    wheres: [] as Array<{ table: string; condition: unknown }>,
    inserted: [] as Array<Array<Record<string, unknown>>>,
    deleted: [] as unknown[],
}))

vi.mock("@/db", async () => {
    const schema = await import("@/db/schema")
    const { getTableName } = await import("drizzle-orm")
    const select = () => {
        let table = ""
        const chain = {
            from(t: Parameters<typeof getTableName>[0]) {
                table = getTableName(t)
                h.events.push(`select:${table}`)
                return chain
            },
            where(condition: unknown) {
                h.wheres.push({ table, condition })
                return chain
            },
            orderBy: () => chain,
            limit: () => chain,
            then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
                Promise.resolve(table === "documents" ? h.existing : []).then(resolve, reject),
        }
        return chain
    }
    const tx = {
        select,
        execute: async (query: unknown) => {
            h.events.push("execute")
            h.executed.push(query)
        },
        insert: () => ({
            values: (rows: Array<Record<string, unknown>>) => ({
                onConflictDoUpdate: async () => {
                    h.events.push("insert")
                    h.inserted.push(rows)
                },
            }),
        }),
        delete: () => ({
            where: async (condition: unknown) => {
                h.events.push("delete")
                h.deleted.push(condition)
            },
        }),
    }
    return { ...schema, db: { select, transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } }
})

import { applyDocuments, getDocumentSources, type DocumentDraft } from "@/db/queries/documents"
import { DatabaseError } from "@/db/queries/errors"

const dialect = new PgDialect()
const toQuery = (value: unknown) => dialect.sqlToQuery(value as SQL)
const draft = (id: string, hash: string): DocumentDraft => ({
    source_type: "project", source_id: id, type: "project", text: `text ${id}`, content_hash: hash,
})
const stored = (id: number, sourceId: string, hash: string) => ({
    id, source_type: "project", source_id: sourceId, content_hash: hash,
})
const embeddings = (...hashes: string[]) => new Map(hashes.map((x) => [x, [0.1, 0.2]]))

beforeEach(() => {
    h.events.length = 0
    h.executed.length = 0
    h.wheres.length = 0
    h.inserted.length = 0
    h.deleted.length = 0
    h.existing = []
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("getDocumentSources", () => {
    it.each(["projects", "certifications", "skills", "expertise", "work_experiences"])(
        "reads only is_active = true rows from %s",
        async (table) => {
            await getDocumentSources()
            const where = h.wheres.find((w) => w.table === table)
            expect(toQuery(where?.condition)).toMatchObject({ sql: `"${table}"."is_active" = $1`, params: [true] })
        },
    )

    it("reads profile id 1 and returns null when there is none", async () => {
        const sources = await getDocumentSources()
        expect(sources.profile).toBeNull()
        expect(toQuery(h.wheres.find((w) => w.table === "profile")?.condition).params).toEqual([1])
    })
})

describe("applyDocuments", () => {
    it("takes the advisory lock before reading sources or documents", async () => {
        await applyDocuments(() => [], new Map())
        expect(h.events[0]).toBe("execute")
        expect(toQuery(h.executed[0]).sql).toContain("pg_advisory_xact_lock")
        expect(h.events).toContain("select:projects")
        expect(h.events).toContain("select:documents")
    })

    it("skips unchanged rows, even if an embedding is supplied", async () => {
        h.existing = [stored(1, "1", "h1")]
        await expect(applyDocuments(() => [draft("1", "h1")], embeddings("h1"))).resolves.toEqual({ upserted: 0, deleted: 0 })
        expect(h.inserted).toEqual([])
        expect(h.deleted).toEqual([])
    })

    it("upserts a changed row that has an embedding", async () => {
        h.existing = [stored(1, "1", "old")]
        await expect(applyDocuments(() => [draft("1", "new")], embeddings("new"))).resolves.toEqual({ upserted: 1, deleted: 0 })
        expect(h.inserted).toEqual([[{ ...draft("1", "new"), embedding: [0.1, 0.2] }]])
    })

    it("upserts a brand new row", async () => {
        await expect(applyDocuments(() => [draft("2", "h2")], embeddings("h2"))).resolves.toEqual({ upserted: 1, deleted: 0 })
    })

    it("keeps the old row when a changed row has no embedding", async () => {
        h.existing = [stored(1, "1", "old")]
        await expect(applyDocuments(() => [draft("1", "new")], new Map())).resolves.toEqual({ upserted: 0, deleted: 0 })
        expect(h.inserted).toEqual([])
        expect(h.deleted).toEqual([])
    })

    it("deletes exactly the rows whose keys are missing from desired", async () => {
        h.existing = [stored(1, "1", "h1"), stored(2, "2", "h2"), { ...stored(3, "1", "h1"), source_type: "work" }]
        await expect(applyDocuments(() => [draft("1", "h1")], new Map())).resolves.toEqual({ upserted: 0, deleted: 2 })
        expect(h.deleted).toHaveLength(1)
        expect(toQuery(h.deleted[0])).toMatchObject({ sql: `"documents"."id" in ($1, $2)`, params: [2, 3] })
    })

    it("chunks upserts by 50", async () => {
        const drafts = Array.from({ length: 120 }, (_, i) => draft(String(i), `h${i}`))
        await applyDocuments(() => drafts, embeddings(...drafts.map((d) => d.content_hash)))
        expect(h.inserted.map((rows) => rows.length)).toEqual([50, 50, 20])
    })

    it("maps a failure to DatabaseError without leaking the message", async () => {
        const err = await applyDocuments(() => {
            throw new Error("secret-host refused")
        }, new Map()).catch((e: unknown) => e)
        expect(err).toBeInstanceOf(DatabaseError)
        expect((err as Error).message).not.toContain("secret-host")
    })
})
