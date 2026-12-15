'use client'

import { usePathname } from "next/navigation"
import { ThemeProvider } from "next-themes"

// The admin area (dynamic, nonce CSP) mounts its own ThemeProvider with the request nonce
// (see components/admin/AdminThemeProvider). Reading the path here keeps public pages static.
export function Providers({children}:{children:React.ReactNode}) {
    const pathname = usePathname()
    if (pathname === "/admin" || pathname?.startsWith("/admin/")) return <>{children}</>
    return <ThemeProvider attribute={["class", "data-theme"]} defaultTheme="system" enableSystem>{children}</ThemeProvider>
}
