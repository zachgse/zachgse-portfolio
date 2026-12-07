import type { Metadata } from "next"
import { headers } from "next/headers"
import AdminThemeProvider from "@/components/admin/AdminThemeProvider"

export const metadata: Metadata = {
    title: {
        template: "Zach Estrella | Admin | %s",
        default: "Zach Estrella | Admin",
    },
    robots: { index: false, follow: false },
}

// Reading the nonce makes /admin dynamic (intended); public pages are unaffected.
const AdminLayout = async ({ children }: Readonly<{ children: React.ReactNode }>) => {
    const nonce = (await headers()).get("x-nonce") ?? undefined

    return (
        <AdminThemeProvider nonce={nonce}>
            <div className="min-h-screen bg-[#f2f1f6] p-4 text-gray-900 dark:bg-[#313131] dark:text-gray-100 sm:p-6">
                <div className="mx-auto w-full max-w-5xl">{children}</div>
            </div>
        </AdminThemeProvider>
    )
}

export default AdminLayout
