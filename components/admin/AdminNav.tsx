"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const links = [
    { href: "/admin", label: "Overview", exact: true },
    { href: "/admin/projects", label: "Projects" },
    { href: "/admin/certifications", label: "Certifications" },
    { href: "/admin/assistant", label: "Assistant" },
]

const AdminNav = () => {
    const pathname = usePathname()

    return (
        <nav aria-label="Admin" className="flex gap-1">
            {links.map(({ href, label, exact }) => {
                const active = exact ? pathname === href : pathname.startsWith(href)
                return (
                    <Link
                        key={href}
                        href={href}
                        aria-current={active ? "page" : undefined}
                        className={`btn btn-sm ${active ? "btn-neutral" : "btn-ghost text-gray-800 dark:text-gray-200"}`}
                    >
                        {label}
                    </Link>
                )
            })}
        </nav>
    )
}

export default AdminNav
