import { requireAdmin } from "@/lib/auth"
import { logout } from "@/app/admin/actions"
import AdminNav from "@/components/admin/AdminNav"
import ThemeToggle from "@/components/admin/ThemeToggle"
import AssistantLauncher from "@/components/admin/AssistantLauncher"

const DashboardLayout = async ({ children }: Readonly<{ children: React.ReactNode }>) => {
    const admin = await requireAdmin()

    return (
        <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm dark:bg-[#232323] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-2">
                    <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">Portfolio admin</p>
                    <AdminNav />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">{admin.email}</span>
                    <ThemeToggle />
                    <form action={logout}>
                        <button type="submit" className="btn btn-neutral btn-sm">
                            Log out
                        </button>
                    </form>
                </div>
            </header>
            <main>{children}</main>
            <AssistantLauncher />
        </div>
    )
}

export default DashboardLayout
