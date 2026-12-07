import "server-only"
import { createHash, timingSafeEqual } from "node:crypto"
import { createServerClient } from "@supabase/ssr"
import type { User } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

/**
 * Cookie-bound Supabase server client with hardened auth cookie options
 * (httpOnly, sameSite=lax, secure in production). The admin area never needs
 * the browser to read the session, so httpOnly is safe here.
 * Must be used for sign-in too, so the cookies are written with these flags.
 */
export const createAdminSupabase = async () => {
    const cookieStore = await cookies()

    return createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
        {
            cookieOptions: {
                httpOnly: true,
                sameSite: "lax",
                secure: process.env.NODE_ENV === "production",
                path: "/",
            },
            cookies: {
                getAll() {
                    return cookieStore.getAll()
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options)
                        )
                    } catch {
                        // Called from a Server Component (read-only cookies); proxy refreshes the session.
                    }
                },
            },
        }
    )
}

export const isAdminEmail = (email: string | null | undefined): boolean => {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    if (!adminEmail || !email) return false
    return email.trim().toLowerCase() === adminEmail
}

/** Verified admin user (JWT checked by Supabase via getUser) or null. Fails closed. */
export const getAdmin = async (): Promise<User | null> => {
    if (!process.env.ADMIN_EMAIL) return null
    const supabase = await createAdminSupabase()
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) return null
    return isAdminEmail(data.user.email) ? data.user : null
}

/** For pages and server actions: returns the admin or redirects to the login page. */
export const requireAdmin = async (): Promise<User> => {
    const admin = await getAdmin()
    if (!admin) redirect("/admin/login")
    return admin
}

const sha256 = (value: string) => createHash("sha256").update(value).digest()

/** Constant-time check of `Authorization: Bearer <ADMIN_API_TOKEN>`. */
export const verifyApiToken = (request: Request): boolean => {
    const expected = process.env.ADMIN_API_TOKEN
    if (!expected || expected.length < 32) return false

    const header = request.headers.get("authorization")
    if (!header) return false
    const match = /^Bearer\s+(.+)$/i.exec(header.trim())
    if (!match) return false

    return timingSafeEqual(sha256(match[1]), sha256(expected))
}

export type ApiAuthResult = { ok: true; via: "token" | "session" } | { ok: false }

/** Accepts a valid Bearer token or an admin session cookie. */
export const authorizeApiRequest = async (request: Request): Promise<ApiAuthResult> => {
    if (verifyApiToken(request)) return { ok: true, via: "token" }
    if (await getAdmin()) return { ok: true, via: "session" }
    return { ok: false }
}
