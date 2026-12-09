import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    revalidatePath: vi.fn(),
    q: {} as Record<string, ReturnType<typeof import("vitest").vi.fn>>,
}))

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn(), revalidatePath: h.revalidatePath }))
vi.mock("@/lib/auth", () => ({ requireAdmin: h.requireAdmin }))
vi.mock("@/db/queries", async () => {
    const errors = await import("@/db/queries/errors")
    for (const n of [
        "createResume", "updateResume", "setCurrentResume", "deleteResume",
        "createSkill", "updateSkill", "setSkillActive", "deleteSkill",
        "createExpertise", "updateExpertise", "setExpertiseActive", "deleteExpertise",
        "createWorkExperience", "updateWorkExperience", "setWorkExperienceActive", "deleteWorkExperience",
        "upsertProfile",
    ]) h.q[n] = vi.fn(async () => ({}))
    return {
        ConflictError: errors.ConflictError,
        DatabaseError: errors.DatabaseError,
        NotFoundError: errors.NotFoundError,
        ValidationError: errors.ValidationError,
        ...h.q,
    }
})

import * as resume from "@/app/admin/(dashboard)/resume/actions"
import * as skills from "@/app/admin/(dashboard)/skills/actions"
import * as expertise from "@/app/admin/(dashboard)/expertise/actions"
import * as work from "@/app/admin/(dashboard)/work/actions"
import * as about from "@/app/admin/(dashboard)/about/actions"
import { ConflictError, DatabaseError, NotFoundError, ValidationError } from "@/db/queries"
import { z } from "zod"

const zerr = () => {
    const r = z.object({ name: z.string() }).safeParse({})
    return new ValidationError((r as { error: z.ZodError }).error)
}

type Fn = (...a: never[]) => Promise<unknown>
const calls: Array<[string, string, Fn, unknown[], string, string[]]> = [
    // module, action, fn, args, path, queries touched
    ["resume", "saveResume(create)", resume.saveResume as Fn, [null, {}], "/admin/resume", ["createResume"]],
    ["resume", "saveResume(edit)", resume.saveResume as Fn, [1, {}], "/admin/resume", ["updateResume"]],
    ["resume", "setCurrentResumeAction", resume.setCurrentResumeAction as Fn, [1], "/admin/resume", ["setCurrentResume"]],
    ["resume", "removeResume", resume.removeResume as Fn, [1], "/admin/resume", ["deleteResume"]],
    ["skills", "saveSkill", skills.saveSkill as Fn, [null, {}], "/admin/skills", ["createSkill"]],
    ["skills", "removeSkill", skills.removeSkill as Fn, [1], "/admin/skills", ["deleteSkill"]],
    ["expertise", "saveExpertise", expertise.saveExpertise as Fn, [null, {}], "/admin/expertise", ["createExpertise"]],
    ["expertise", "removeExpertise", expertise.removeExpertise as Fn, [1], "/admin/expertise", ["deleteExpertise"]],
    ["work", "saveWorkExperience", work.saveWorkExperience as Fn, [1, {}], "/admin/work", ["updateWorkExperience"]],
    ["work", "removeWorkExperience", work.removeWorkExperience as Fn, [1], "/admin/work", ["deleteWorkExperience"]],
    ["about", "saveProfile", about.saveProfile as Fn, [{}], "/admin/about", ["upsertProfile"]],
]

const toggles: Array<[string, Fn, string]> = [
    ["toggleSkillActive", skills.toggleSkillActive as Fn, "setSkillActive"],
    ["toggleExpertiseActive", expertise.toggleExpertiseActive as Fn, "setExpertiseActive"],
    ["toggleWorkExperienceActive", work.toggleWorkExperienceActive as Fn, "setWorkExperienceActive"],
]

beforeEach(() => {
    h.requireAdmin.mockReset().mockResolvedValue({ id: "1" })
    h.revalidatePath.mockReset()
    for (const f of Object.values(h.q)) f.mockReset().mockResolvedValue({})
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe.each(calls)("%s %s", (_m, _n, fn, args, path, touched) => {
    const run = () => (fn as (...a: unknown[]) => Promise<unknown>)(...args)
    it("enforces requireAdmin before any query", async () => {
        h.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"))
        await expect(run()).rejects.toThrow("NEXT_REDIRECT")
        for (const f of Object.values(h.q)) expect(f).not.toHaveBeenCalled()
        expect(h.revalidatePath).not.toHaveBeenCalled()
    })
    it("success -> { ok: true } and revalidatePath", async () => {
        expect(await run()).toEqual({ ok: true })
        expect(h.q[touched[0]]).toHaveBeenCalled()
        expect(h.revalidatePath).toHaveBeenCalledWith(path)
    })
    it("ValidationError -> fieldErrors + formError, no revalidate", async () => {
        h.q[touched[0]].mockRejectedValue(zerr())
        const r = (await run()) as { fieldErrors?: object; formError?: string }
        expect(r.fieldErrors).toHaveProperty("name")
        expect(r.formError).toBeTruthy()
        expect(h.revalidatePath).not.toHaveBeenCalled()
    })
    it("ConflictError with field -> that field error", async () => {
        h.q[touched[0]].mockRejectedValue(new ConflictError("dup", "slug"))
        const r = (await run()) as { fieldErrors?: Record<string, string[]>; formError?: string }
        expect(r.fieldErrors).toEqual({ slug: ["dup"] })
        expect(r.formError).toBe("dup")
    })
    it("NotFoundError -> formError 'not found'", async () => {
        h.q[touched[0]].mockRejectedValue(new NotFoundError("Thing"))
        expect(((await run()) as { formError: string }).formError).toMatch(/not found/i)
    })
    it("DatabaseError -> generic message without leaking details", async () => {
        h.q[touched[0]].mockRejectedValue(new DatabaseError())
        const r = (await run()) as { formError: string }
        expect(r.formError).toMatch(/^Could not (save|update|delete)/)
    })
})

describe.each(toggles)("%s", (_n, fn, query) => {
    const fd = (o: Record<string, string>) => {
        const f = new FormData()
        for (const [k, v] of Object.entries(o)) f.set(k, v)
        return f
    }
    it("requireAdmin enforced", async () => {
        h.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"))
        await expect((fn as (f: FormData) => Promise<void>)(fd({ id: "1", active: "true" }))).rejects.toThrow("NEXT_REDIRECT")
        expect(h.q[query]).not.toHaveBeenCalled()
    })
    it("valid toggle calls query with id and boolean", async () => {
        await (fn as (f: FormData) => Promise<void>)(fd({ id: "4", active: "false" }))
        expect(h.q[query]).toHaveBeenCalledWith(4, false)
    })
    it("invalid ids are ignored", async () => {
        for (const id of ["0", "-1", "abc", "1.5", ""]) await (fn as (f: FormData) => Promise<void>)(fd({ id, active: "true" }))
        expect(h.q[query]).not.toHaveBeenCalled()
    })
    it("NotFound swallowed, other errors rethrown", async () => {
        h.q[query].mockRejectedValueOnce(new NotFoundError("x"))
        await expect((fn as (f: FormData) => Promise<void>)(fd({ id: "1", active: "true" }))).resolves.toBeUndefined()
        h.q[query].mockRejectedValueOnce(new Error("boom"))
        await expect((fn as (f: FormData) => Promise<void>)(fd({ id: "1", active: "true" }))).rejects.toThrow("boom")
    })
})
