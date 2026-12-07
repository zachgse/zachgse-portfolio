import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

// UX-only gate. Every admin page and action must still call requireAdmin().
export async function proxy(request: NextRequest) {
    let response = NextResponse.next({ request })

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
                    response = NextResponse.next({ request })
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
        response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
        return redirect
    }

    if (!data.user && !isLogin) return redirectTo("/admin/login")
    if (data.user && isLogin) return redirectTo("/admin")

    return response
}

export const config = {
    matcher: "/admin/:path*",
}
