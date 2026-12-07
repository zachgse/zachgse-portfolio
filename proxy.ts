import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

// Nonce-based CSP for /admin (Next.js applies the nonce to its own scripts during dynamic rendering).
const buildCsp = (nonce: string) => {
    const isDev = process.env.NODE_ENV !== "production"
    let supabase = ""
    try {
        supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin
    } catch {
        // no Supabase origin configured
    }
    return [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
        `style-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-inline'" : ""}`,
        "style-src-attr 'unsafe-inline'",
        ["img-src 'self'", supabase, "data: blob:"].filter(Boolean).join(" "),
        "font-src 'self'",
        ["connect-src 'self'", supabase, isDev ? "ws: wss:" : ""].filter(Boolean).join(" "),
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ].join("; ")
}

// UX-only gate. Every admin page and action must still call requireAdmin().
export async function proxy(request: NextRequest) {
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
    const csp = buildCsp(nonce)
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set("x-nonce", nonce)
    requestHeaders.set("Content-Security-Policy", csp)

    const next = () => {
        const res = NextResponse.next({ request: { headers: requestHeaders } })
        res.headers.set("Content-Security-Policy", csp)
        return res
    }
    let response = next()

    const supabase = createServerClient(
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
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    requestHeaders.set("cookie", request.cookies.toString())
                    response = next()
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    const { data } = await supabase.auth.getUser()
    const { pathname } = request.nextUrl
    const isLogin = pathname === "/admin/login" || pathname === "/admin/login/"

    const redirectTo = (path: string) => {
        const redirect = NextResponse.redirect(new URL(path, request.url))
        redirect.headers.set("Cache-Control", "no-store")
        response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
        return redirect
    }

    // Same comparison as isAdminEmail() in lib/auth.ts (inlined: that module imports server-only).
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
    const userEmail = data.user?.email?.trim().toLowerCase()
    const isAdmin = !!adminEmail && !!userEmail && userEmail === adminEmail

    // Non-admin sessions must not be bounced to /admin, or requireAdmin() would loop them back here.
    if (!isAdmin && !isLogin) return redirectTo("/admin/login")
    if (isAdmin && isLogin) return redirectTo("/admin")

    return response
}

export const config = {
    matcher: "/admin/:path*",
}
