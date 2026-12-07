"use client"

import { Award, Folder, LayoutDashboard } from "lucide-react"
import AppShell from "@/components/reusable/AppShell"
import type { NavItem } from "@/components/reusable/Sidebar"
import AssistantLauncher from "@/components/admin/AssistantLauncher"

const links: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/projects", label: "Projects", icon: Folder },
    { href: "/admin/certifications", label: "Certifications", icon: Award },
]

type AdminShellProps = {
    email: string
    logout: () => void | Promise<void>
    children: React.ReactNode
}

const AdminShell = ({ email, logout, children }: AdminShellProps) => (
    <AppShell
        links={links}
        subtitle="Admin"
        footer={
            <div className="flex w-full flex-col items-center gap-2">
                <p className="max-w-full truncate text-xs text-gray-500 dark:text-gray-400">{email}</p>
                <form action={logout} className="w-full">
                    <button type="submit" className="btn btn-neutral btn-sm w-full">
                        Log out
                    </button>
                </form>
            </div>
        }
        floating={<AssistantLauncher />}
    >
        {children}
    </AppShell>
)

export default AdminShell
