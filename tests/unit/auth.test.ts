import { beforeEach, describe, expect, it, vi } from "vitest"

const getUser = vi.fn()
vi.mock("@supabase/ssr", () => ({
    createServerClient: vi.fn(() => ({ auth: { getUser } })),
}))
vi.mock("next/headers", () => ({
    cookies: vi.fn(async () => ({ getAll: () => [], set: vi.fn() })),
}))
class RedirectError extends Error {
    constructor(readonly url: string) {
        super("NEXT_REDIRECT")
    }
}
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new RedirectError(url)
    }),
}))

import { authorizeApiRequest, getAdmin, isAdminEmail, requireAdmin, verifyApiToken } from "@/lib/auth"

const TOKEN = "t".repeat(64)
const withAuth = (h?: string) => new Request("http://localhost/x", { headers: h === undefined ? {} : { authorization: h } })

beforeEach(() => {
    process.env.ADMIN_EMAIL = "admin@example.com"
    process.env.ADMIN_API_TOKEN = TOKEN
    getUser.mockReset()
})

describe("verifyApiToken", () => {
    it("accepts exact match", () => {
        expect(verifyApiToken(withAuth(`Bearer ${TOKEN}`))).toBe(true)
        expect(verifyApiToken(withAuth(`bearer ${TOKEN}`))).toBe(true)
    })
    it("rejects missing header", () => expect(verifyApiToken(withAuth())).toBe(false))
    it("rejects non-Bearer", () => {
        expect(verifyApiToken(withAuth(`Basic ${TOKEN}`))).toBe(false)
        expect(verifyApiToken(withAuth(TOKEN))).toBe(false)
        expect(verifyApiToken(withAuth("Bearer"))).toBe(false)
    })
    it("rejects wrong token", () => {
        expect(verifyApiToken(withAuth(`Bearer ${"x".repeat(64)}`))).toBe(false)
        expect(verifyApiToken(withAuth(`Bearer ${TOKEN}x`))).toBe(false)
        expect(verifyApiToken(withAuth(`Bearer ${TOKEN.slice(1)}`))).toBe(false)
    })
    it("fails closed when env unset or empty", () => {
        delete process.env.ADMIN_API_TOKEN
        expect(verifyApiToken(withAuth("Bearer undefined"))).toBe(false)
        process.env.ADMIN_API_TOKEN = ""
        expect(verifyApiToken(withAuth("Bearer "))).toBe(false)
    })
    it("fails closed when env token shorter than 32 chars", () => {
        process.env.ADMIN_API_TOKEN = "short-token"
        expect(verifyApiToken(withAuth("Bearer short-token"))).toBe(false)
        process.env.ADMIN_API_TOKEN = "a".repeat(31)
        expect(verifyApiToken(withAuth(`Bearer ${"a".repeat(31)}`))).toBe(false)
        process.env.ADMIN_API_TOKEN = "a".repeat(32)
        expect(verifyApiToken(withAuth(`Bearer ${"a".repeat(32)}`))).toBe(true)
    })
})

describe("isAdminEmail", () => {
    it("is case-insensitive and trims", () => {
        expect(isAdminEmail("ADMIN@Example.com")).toBe(true)
        expect(isAdminEmail("  admin@example.com ")).toBe(true)
    })
    it("rejects others / empty", () => {
        expect(isAdminEmail("other@example.com")).toBe(false)
        expect(isAdminEmail(null)).toBe(false)
        expect(isAdminEmail("")).toBe(false)
        expect(isAdminEmail("admin@example.com.evil.com")).toBe(false)
    })
    it("fails closed when ADMIN_EMAIL unset", () => {
        delete process.env.ADMIN_EMAIL
        expect(isAdminEmail("admin@example.com")).toBe(false)
        expect(isAdminEmail(undefined)).toBe(false)
    })
})

describe("getAdmin", () => {
    it("returns the user for the admin email (case-insensitive)", async () => {
        getUser.mockResolvedValue({ data: { user: { id: "1", email: "Admin@EXAMPLE.com" } }, error: null })
        expect(await getAdmin()).toMatchObject({ id: "1" })
    })
    it("null for non-admin", async () => {
        getUser.mockResolvedValue({ data: { user: { id: "2", email: "someone@example.com" } }, error: null })
        expect(await getAdmin()).toBeNull()
    })
    it("null when ADMIN_EMAIL unset, without calling supabase", async () => {
        delete process.env.ADMIN_EMAIL
        expect(await getAdmin()).toBeNull()
        expect(getUser).not.toHaveBeenCalled()
    })
    it("null on supabase error or no user", async () => {
        getUser.mockResolvedValue({ data: { user: { email: "admin@example.com" } }, error: new Error("bad jwt") })
        expect(await getAdmin()).toBeNull()
        getUser.mockResolvedValue({ data: { user: null }, error: null })
        expect(await getAdmin()).toBeNull()
    })
})

describe("requireAdmin", () => {
    it("redirects to /admin/login when unauthenticated", async () => {
        getUser.mockResolvedValue({ data: { user: null }, error: null })
        await expect(requireAdmin()).rejects.toMatchObject({ url: "/admin/login" })
    })
    it("returns the admin", async () => {
        getUser.mockResolvedValue({ data: { user: { id: "1", email: "admin@example.com" } }, error: null })
        await expect(requireAdmin()).resolves.toMatchObject({ id: "1" })
    })
})

describe("authorizeApiRequest", () => {
    it("token wins and does not hit supabase", async () => {
        expect(await authorizeApiRequest(withAuth(`Bearer ${TOKEN}`))).toEqual({ ok: true, via: "token" })
        expect(getUser).not.toHaveBeenCalled()
    })
    it("falls back to session", async () => {
        getUser.mockResolvedValue({ data: { user: { email: "admin@example.com" } }, error: null })
        expect(await authorizeApiRequest(withAuth())).toEqual({ ok: true, via: "session" })
    })
    it("wrong token + no session is rejected", async () => {
        getUser.mockResolvedValue({ data: { user: null }, error: null })
        expect(await authorizeApiRequest(withAuth("Bearer nope"))).toEqual({ ok: false })
    })
})
