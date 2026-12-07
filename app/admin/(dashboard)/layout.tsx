import { requireAdmin } from "@/lib/auth"
import { logout } from "@/app/admin/actions"
import AdminShell from "@/components/admin/AdminShell"

const DashboardLayout = async ({ children }: Readonly<{ children: React.ReactNode }>) => {
    const admin = await requireAdmin()

    return (
        <AdminShell email={admin.email ?? ""} logout={logout}>
            {children}
        </AdminShell>
    )
}

export default DashboardLayout
