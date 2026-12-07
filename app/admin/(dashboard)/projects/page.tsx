import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { listProjects } from "@/db/queries"
import ProjectsTable from "@/components/admin/ProjectsTable"

export const metadata: Metadata = { title: "Projects" }

const ProjectsAdminPage = async () => {
    await requireAdmin()
    const projects = await listProjects({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <ProjectsTable data={projects} />
        </div>
    )
}

export default ProjectsAdminPage
