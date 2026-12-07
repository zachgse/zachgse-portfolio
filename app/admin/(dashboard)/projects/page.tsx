import type { Metadata } from "next"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth"
import { listProjects } from "@/db/queries"
import ProjectsTable from "@/components/admin/ProjectsTable"

export const metadata: Metadata = { title: "Projects" }

const ProjectsAdminPage = async () => {
    await requireAdmin()
    const projects = await listProjects({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Projects</h1>
                <Link href="/admin/projects/new" className="btn btn-neutral btn-sm">
                    New project
                </Link>
            </div>
            <ProjectsTable data={projects} />
        </div>
    )
}

export default ProjectsAdminPage
