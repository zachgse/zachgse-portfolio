import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ fns: {} as Record<string, ReturnType<typeof import("vitest").vi.fn>> }))

vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn() }))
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
import { adminTools, getAdminTool, ToolInputError, toToolErrorInfo } from "@/lib/admin-tools"
import { ConflictError, DatabaseError, NotFoundError, ValidationError } from "@/db/queries/errors"

const f = h.fns
const run = (name: string, args: Record<string, unknown>) => {
    const tool = getAdminTool(name)!
    return tool.handler(z.object(tool.shape).parse(args))
}

beforeEach(() => {
    for (const fn of Object.values(f)) fn.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("registry", () => {
    it("has the 16 tools with correct kinds", () => {
        expect(adminTools).toHaveLength(16)
        const kinds = Object.fromEntries(adminTools.map((t) => [t.name, t.kind]))
        expect(kinds).toEqual({
            list_projects: "read",
            get_project: "read",
            create_project: "write",
            update_project: "write",
            set_project_active: "write",
            list_certifications: "read",
            get_certification: "read",
            create_certification: "write",
            update_certification: "write",
            set_certification_active: "write",
            list_skills: "read",
            create_skill: "write",
            list_expertise: "read",
            update_expertise: "write",
            get_profile: "read",
            update_profile_bio: "write",
        })
        expect(adminTools.some((t) => /delete|remove/i.test(t.name))).toBe(false)
    })
    it("getAdminTool returns undefined for unknown names", () => {
        expect(getAdminTool("drop_tables")).toBeUndefined()
        expect(getAdminTool("create_project")?.name).toBe("create_project")
    })
})

describe("handlers", () => {
    it("get_project requires exactly one of id/slug", async () => {
        for (const args of [{}, { id: 1, slug: "a" }]) {
            await expect(run("get_project", args)).rejects.toThrow("Provide exactly one of id or slug")
        }
        expect(f.getProjectById).not.toHaveBeenCalled()
        expect(f.getProjectBySlug).not.toHaveBeenCalled()
    })
    it("get_project by slug includes inactive; not found -> ToolInputError", async () => {
        f.getProjectBySlug.mockResolvedValue(null)
        const p = run("get_project", { slug: "x" })
        await expect(p).rejects.toBeInstanceOf(ToolInputError)
        await expect(p).rejects.toThrow("Project not found")
        expect(f.getProjectBySlug).toHaveBeenCalledWith("x", { includeInactive: true })
    })
    it("get_certification not found -> ToolInputError", async () => {
        f.getCertificationById.mockResolvedValue(null)
        await expect(run("get_certification", { id: 5 })).rejects.toThrow("Certification not found")
    })
    it("update_project preserves omitted tags/images/is_active", async () => {
        f.getProjectById.mockResolvedValue({ id: 1, tags: [{ tag: "a" }], images: [{ url: "https://x.com/i.png" }], is_active: false })
        f.updateProject.mockResolvedValue({ id: 1 })
        await run("update_project", { id: 1, name: "new" })
        expect(f.updateProject).toHaveBeenCalledWith(1, {
            name: "new",
            tags: [{ tag: "a" }],
            images: [{ url: "https://x.com/i.png" }],
            is_active: false,
        })
    })
    it("update_project lets explicit values override current ones", async () => {
        f.getProjectById.mockResolvedValue({ id: 1, tags: [{ tag: "a" }], images: [], is_active: false })
        f.updateProject.mockResolvedValue({ id: 1 })
        await run("update_project", { id: 1, tags: [{ tag: "b" }], is_active: true })
        expect(f.updateProject).toHaveBeenCalledWith(1, expect.objectContaining({ tags: [{ tag: "b" }], is_active: true, images: [] }))
    })
    it("update_project / update_certification on a missing row: not found, no write", async () => {
        f.getProjectById.mockResolvedValue(null)
        f.getCertificationById.mockResolvedValue(null)
        await expect(run("update_project", { id: 1, name: "n" })).rejects.toThrow("Project not found")
        await expect(run("update_certification", { id: 1, title: "n" })).rejects.toThrow("Certification not found")
        expect(f.updateProject).not.toHaveBeenCalled()
        expect(f.updateCertification).not.toHaveBeenCalled()
    })
    it("update_certification preserves is_active", async () => {
        f.getCertificationById.mockResolvedValue({ id: 2, is_active: false })
        f.updateCertification.mockResolvedValue({ id: 2 })
        await run("update_certification", { id: 2, title: "T" })
        expect(f.updateCertification).toHaveBeenCalledWith(2, { title: "T", is_active: false })
    })
    it("set_*_active delegate to the DAL", async () => {
        f.setProjectActive.mockResolvedValue({ id: 1 })
        f.setCertificationActive.mockResolvedValue({ id: 2 })
        await run("set_project_active", { id: 1, active: false })
        await run("set_certification_active", { id: 2, active: true })
        expect(f.setProjectActive).toHaveBeenCalledWith(1, false)
        expect(f.setCertificationActive).toHaveBeenCalledWith(2, true)
    })
    it("list defaults includeInactive to true", async () => {
        f.listProjects.mockResolvedValue([{ id: 1 }])
        f.countProjects.mockResolvedValue(1)
        expect(await run("list_projects", {})).toEqual({ items: [{ id: 1 }], total: 1 })
        expect(f.countProjects).toHaveBeenCalledWith({ includeInactive: true })
    })
})

describe("toToolErrorInfo", () => {
    it("ToolInputError passes its message", () => {
        expect(toToolErrorInfo(new ToolInputError("Project not found"))).toEqual({ message: "Project not found" })
    })
    it("ValidationError -> Validation failed + fieldErrors", () => {
        const e = z.object({ a: z.string() }).safeParse({})
        if (e.success) throw new Error()
        const info = toToolErrorInfo(new ValidationError(e.error))
        expect(info.message).toBe("Validation failed")
        expect(info.fieldErrors?.a).toBeDefined()
    })
    it("NotFoundError / ConflictError", () => {
        expect(toToolErrorInfo(new NotFoundError("Project")).message).toMatch(/Project/)
        expect(toToolErrorInfo(new ConflictError("dup", "slug"))).toEqual({ message: "dup", fieldErrors: { slug: ["dup"] } })
    })
    it("DatabaseError and unknown errors -> generic, no leak", () => {
        for (const err of [new DatabaseError("pw=hunter2"), new Error("SELECT * FROM secrets"), "string", null]) {
            const info = toToolErrorInfo(err)
            expect(info).toEqual({ message: "Internal server error" })
        }
    })
})
