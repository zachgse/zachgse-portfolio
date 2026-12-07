import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    order: [] as string[],
    requireAdmin: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn(),
    fns: {} as Record<string, ReturnType<typeof import("vitest").vi.fn>>,
}))

class RedirectError extends Error {
    constructor(readonly url: string) {
        super("NEXT_REDIRECT")
    }
}
vi.mock("next/navigation", () => ({
    redirect: (url: string) => {
        h.redirect(url)
        throw new RedirectError(url)
    },
}))
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn(), revalidatePath: h.revalidatePath }))
vi.mock("@/lib/auth", async () => {
    // keep the real isAdminEmail
    const real = (email: string | null | undefined) => {
        const a = process.env.ADMIN_EMAIL?.trim().toLowerCase()
        return !!a && !!email && email.trim().toLowerCase() === a
    }
    return {
        isAdminEmail: real,
        requireAdmin: h.requireAdmin,
        createAdminSupabase: vi.fn(async () => ({ auth: { signInWithPassword: h.signIn, signOut: h.signOut } })),
    }
})
vi.mock("@/db/queries", async () => {
    const errors = await import("@/db/queries/errors")
    for (const n of ["createProject", "updateProject", "setProjectActive", "createCertification", "updateCertification", "setCertificationActive"]) {
        h.fns[n] = vi.fn(async () => {
            h.order.push(n)
            return {}
        })
    }
    return {
        ConflictError: errors.ConflictError,
        DatabaseError: errors.DatabaseError,
        NotFoundError: errors.NotFoundError,
        ValidationError: errors.ValidationError,
        ...h.fns,
    }
})

import { z } from "zod"
import { login } from "@/app/admin/login/actions"
import { logout } from "@/app/admin/actions"
import { saveProject, toggleProjectActive } from "@/app/admin/(dashboard)/projects/actions"
import { saveCertification, toggleCertificationActive } from "@/app/admin/(dashboard)/certifications/actions"
import { ConflictError, NotFoundError, ValidationError } from "@/db/queries/errors"

const GENERIC = { error: "Invalid email or password" }
const fd = (o: Record<string, string>) => {
    const f = new FormData()
    for (const [k, v] of Object.entries(o)) f.set(k, v)
    return f
}
const attempt = (email: string, password: string) => login({ error: null }, fd({ email, password }))

beforeEach(() => {
    h.order.length = 0
    h.requireAdmin.mockReset().mockImplementation(async () => {
        h.order.push("requireAdmin")
        return { id: "1" }
    })
    h.signIn.mockReset()
    h.signOut.mockReset()
    h.revalidatePath.mockClear()
    h.redirect.mockClear()
    for (const fn of Object.values(h.fns)) fn.mockClear()
    process.env.ADMIN_EMAIL = "admin@example.com"
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("login", () => {
    it("every failure mode returns the identical generic error", async () => {
        const results: unknown[] = []
        // bad email format
        results.push(await attempt("not-an-email", "password123"))
        // missing fields
        results.push(await login({ error: null }, new FormData()))
        // short / long password
        results.push(await attempt("admin@example.com", "short"))
        results.push(await attempt("admin@example.com", "x".repeat(129)))
        // non-admin email (never reaches supabase)
        results.push(await attempt("other@example.com", "password123"))
        expect(h.signIn).not.toHaveBeenCalled()
        // supabase error
        h.signIn.mockResolvedValue({ data: { user: null }, error: { message: "Invalid login credentials" } })
        results.push(await attempt("admin@example.com", "password123"))
        // no user and no error
        h.signIn.mockResolvedValue({ data: { user: null }, error: null })
        results.push(await attempt("admin@example.com", "password123"))
        // post-sign-in email mismatch -> sign out
        h.signIn.mockResolvedValue({ data: { user: { email: "someone-else@example.com" } }, error: null })
        results.push(await attempt("admin@example.com", "password123"))
        expect(h.signOut).toHaveBeenCalledTimes(1)
        for (const r of results) expect(r).toEqual(GENERIC)
    })
    it("ADMIN_EMAIL unset -> generic error, no supabase call", async () => {
        delete process.env.ADMIN_EMAIL
        expect(await attempt("admin@example.com", "password123")).toEqual(GENERIC)
        expect(h.signIn).not.toHaveBeenCalled()
    })
    it("success redirects to /admin; email match is case-insensitive", async () => {
        h.signIn.mockResolvedValue({ data: { user: { email: "ADMIN@example.com" } }, error: null })
        await expect(attempt("Admin@Example.com", "password123")).rejects.toMatchObject({ url: "/admin" })
        expect(h.signOut).not.toHaveBeenCalled()
    })
    it("trims the email before validating", async () => {
        h.signIn.mockResolvedValue({ data: { user: { email: "admin@example.com" } }, error: null })
        await expect(attempt("  admin@example.com  ", "password123")).rejects.toMatchObject({ url: "/admin" })
        expect(h.signIn).toHaveBeenCalledWith({ email: "admin@example.com", password: "password123" })
    })
    it("does not leak the supabase error text", async () => {
        h.signIn.mockResolvedValue({ data: { user: null }, error: { message: "Email not confirmed" } })
        expect(JSON.stringify(await attempt("admin@example.com", "password123"))).not.toMatch(/confirmed/)
    })
})

describe("every admin action calls requireAdmin first", () => {
    it("unauthenticated -> redirect, nothing else runs", async () => {
        h.requireAdmin.mockRejectedValue(new RedirectError("/admin/login"))
        const calls: Array<() => Promise<unknown>> = [
            () => saveProject(null, {}),
            () => saveProject(1, {}),
            () => toggleProjectActive(fd({ id: "1", active: "true" })),
            () => saveCertification(null, {}),
            () => saveCertification(1, {}),
            () => toggleCertificationActive(fd({ id: "1", active: "true" })),
            () => logout(),
        ]
        for (const c of calls) await expect(c()).rejects.toMatchObject({ url: "/admin/login" })
        for (const fn of Object.values(h.fns)) expect(fn).not.toHaveBeenCalled()
        expect(h.signOut).not.toHaveBeenCalled()
    })
    it("requireAdmin runs before the DAL", async () => {
        await saveProject(null, {})
        await toggleProjectActive(fd({ id: "1", active: "true" }))
        await saveCertification(2, {})
        await toggleCertificationActive(fd({ id: "1", active: "false" }))
        expect(h.order).toEqual([
            "requireAdmin", "createProject",
            "requireAdmin", "setProjectActive",
            "requireAdmin", "updateCertification",
            "requireAdmin", "setCertificationActive",
        ])
    })
    it("logout signs out then redirects", async () => {
        await expect(logout()).rejects.toMatchObject({ url: "/admin/login" })
        expect(h.signOut).toHaveBeenCalled()
    })
})

describe("save actions", () => {
    it("success returns { ok: true }, revalidates the list path, does not redirect", async () => {
        expect(await saveProject(null, {})).toEqual({ ok: true })
        expect(h.revalidatePath).toHaveBeenLastCalledWith("/admin/projects")
        expect(await saveProject(3, {})).toEqual({ ok: true })
        expect(h.fns.updateProject).toHaveBeenCalledWith(3, {})
        expect(await saveCertification(null, {})).toEqual({ ok: true })
        expect(h.revalidatePath).toHaveBeenLastCalledWith("/admin/certifications")
        expect(await saveCertification(4, {})).toEqual({ ok: true })
        expect(h.revalidatePath).toHaveBeenCalledTimes(4)
        expect(h.redirect).not.toHaveBeenCalled()
    })
    it("failures do not revalidate", async () => {
        h.fns.createProject.mockRejectedValueOnce(new Error("x"))
        await saveProject(null, {})
        expect(h.revalidatePath).not.toHaveBeenCalled()
    })
    it("ValidationError -> fieldErrors + formError, no redirect", async () => {
        const e = z.object({ name: z.string() }).safeParse({})
        if (e.success) throw new Error()
        h.fns.createProject.mockRejectedValueOnce(new ValidationError(e.error))
        const r = await saveProject(null, {})
        expect(r).toMatchObject({ fieldErrors: { name: expect.any(Array) }, formError: "Please fix the errors below" })
    })
    it("ConflictError -> field error on slug", async () => {
        h.fns.updateProject.mockRejectedValueOnce(new ConflictError("A project with this slug already exists", "slug"))
        expect(await saveProject(1, {})).toEqual({
            fieldErrors: { slug: ["A project with this slug already exists"] },
            formError: "A project with this slug already exists",
        })
    })
    it("NotFoundError / unknown error -> generic formError, no leak", async () => {
        h.fns.updateCertification.mockRejectedValueOnce(new NotFoundError("Certification"))
        expect(await saveCertification(1, {})).toEqual({ formError: "Certification not found" })
        h.fns.createCertification.mockRejectedValueOnce(new Error("pg password leak"))
        const r = await saveCertification(null, {})
        expect(JSON.stringify(r)).not.toMatch(/leak/)
        expect(r).toEqual({ formError: "Could not save the certification. Please try again." })
    })
})

describe("toggle actions", () => {
    it("ignore invalid ids without calling the DAL", async () => {
        for (const id of ["0", "-1", "abc", "1.5", "", "99999999999999999999"]) {
            await toggleProjectActive(fd({ id, active: "true" }))
            await toggleCertificationActive(fd({ id, active: "true" }))
        }
        expect(h.fns.setProjectActive).not.toHaveBeenCalled()
        expect(h.fns.setCertificationActive).not.toHaveBeenCalled()
    })
    it("pass boolean from form", async () => {
        await toggleProjectActive(fd({ id: "4", active: "false" }))
        expect(h.fns.setProjectActive).toHaveBeenCalledWith(4, false)
        await toggleProjectActive(fd({ id: "4", active: "true" }))
        expect(h.fns.setProjectActive).toHaveBeenCalledWith(4, true)
    })
    it("swallow NotFoundError but rethrow others", async () => {
        h.fns.setProjectActive.mockRejectedValueOnce(new NotFoundError("Project"))
        await expect(toggleProjectActive(fd({ id: "1", active: "true" }))).resolves.toBeUndefined()
        h.fns.setProjectActive.mockRejectedValueOnce(new Error("db down"))
        await expect(toggleProjectActive(fd({ id: "1", active: "true" }))).rejects.toThrow("db down")
    })
})
