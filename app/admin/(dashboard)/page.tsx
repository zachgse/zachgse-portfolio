import type { Metadata } from "next"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth"
import { countCertifications, countProjects } from "@/db/queries"

export const metadata: Metadata = { title: "Overview" }

const Stat = ({ label, total, active, href }: { label: string; total: number; active: number; href: string }) => (
    <Link href={href} className="card bg-white shadow-sm transition hover:shadow-md dark:bg-[#232323]">
        <div className="card-body">
            <h2 className="card-title text-gray-900 dark:text-gray-100">{label}</h2>
            <p className="text-3xl font-semibold text-gray-900 dark:text-gray-100">{total}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{active} active</p>
        </div>
    </Link>
)

const AdminOverviewPage = async () => {
    await requireAdmin()
    const [projects, activeProjects, certs, activeCerts] = await Promise.all([
        countProjects({ includeInactive: true }),
        countProjects(),
        countCertifications({ includeInactive: true }),
        countCertifications(),
    ])

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Overview</h1>
            <div className="grid gap-4 sm:grid-cols-2">
                <Stat label="Projects" total={projects} active={activeProjects} href="/admin/projects" />
                <Stat label="Certifications" total={certs} active={activeCerts} href="/admin/certifications" />
            </div>
        </div>
    )
}

export default AdminOverviewPage
