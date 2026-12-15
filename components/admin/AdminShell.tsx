"use client"

import { Award, Briefcase, FileText, Folder, Globe, LayoutDashboard, Lightbulb, UserRound, Wrench } from "lucide-react"
import AppShell from "@/components/reusable/AppShell"
import type { NavItem } from "@/components/reusable/Sidebar"
import Card from "@/components/reusable/Card"
import AssistantChat from "@/components/admin/AssistantChat"
import { Toaster } from "@/components/ui/sonner"

const links: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/projects", label: "Projects", icon: Folder },
    { href: "/admin/certifications", label: "Certifications", icon: Award },
    { href: "/admin/resume", label: "Resume", icon: FileText },
    { href: "/admin/skills", label: "Skills", icon: Wrench },
    { href: "/admin/expertise", label: "Expertise", icon: Lightbulb },
    { href: "/admin/about", label: "About", icon: UserRound },
    { href: "/admin/work", label: "Work Experience", icon: Briefcase },
    { href: "/", label: "View Site", icon: Globe, exact: true, reload: true },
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
                    <button type="submit" className="btn btn-error btn-sm w-full text-white">
                        Log out
                    </button>
                </form>
            </div>
        }
        floating={<AssistantChat />}
    >
        <Card className="p-6 lg:min-h-[calc(100dvh-3rem)] lg:-mb-[4.5rem]">{children}</Card>
        <Toaster position="top-right" />
    </AppShell>
)

export default AdminShell
