import { describe, expect, it } from "vitest"
import { z } from "zod"
import { zodResolver } from "@/components/admin/zodResolver"

const schema = z
    .object({
        name: z.string().min(1, "Name required"),
        tags: z.array(z.object({ tag: z.string().min(1, "Tag required") })),
        n: z.number().optional(),
    })
    .refine((v) => v.name !== "bad", { message: "root problem" })

const run = (values: unknown, prepare?: (v: never) => unknown) =>
    zodResolver(schema, prepare as never)(values as never, undefined, {} as never)

describe("zodResolver", () => {
    it("returns values and no errors on success", async () => {
        const v = { name: "x", tags: [{ tag: "a" }] }
        expect(await run(v)).toEqual({ values: v, errors: {} })
    })
    it("maps nested paths such as tags.0.tag", async () => {
        const r = await run({ name: "x", tags: [{ tag: "" }, { tag: "ok" }, { tag: "" }] })
        expect(r.values).toEqual({})
        expect(r.errors).toMatchObject({
            tags: { 0: { tag: { message: "Tag required" } }, 2: { tag: { message: "Tag required" } } },
        })
        expect((r.errors as { tags: Record<string, unknown> }).tags[1]).toBeUndefined()
    })
    it("top-level field errors", async () => {
        const r = await run({ name: "", tags: [] })
        expect(r.errors).toMatchObject({ name: { message: "Name required", type: "too_small" } })
    })
    it("root (schema-level) errors go under `root`", async () => {
        const r = await run({ name: "bad", tags: [] })
        expect(r.errors).toMatchObject({ root: { message: "root problem" } })
    })
    it("keeps only the first error per leaf", async () => {
        const s = z.object({ a: z.string().min(3, "first").regex(/^\d+$/, "second") })
        const r = await zodResolver(s)({ a: "" } as never, undefined, {} as never)
        expect((r.errors as unknown as { a: { message: string } }).a.message).toBe("first")
    })
    it("runs `prepare` and keeps the raw values on success", async () => {
        const raw = { name: "x", tags: [], n: "" }
        const r = await zodResolver(schema, (v: typeof raw) => ({ ...v, n: v.n === "" ? undefined : Number(v.n) }))(raw as never, undefined, {} as never)
        expect(r).toEqual({ values: raw, errors: {} })
    })
})
