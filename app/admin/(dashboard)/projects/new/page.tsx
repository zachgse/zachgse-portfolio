import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import ProjectForm from "@/components/admin/ProjectForm"

export const metadata: Metadata = { title: "New project" }

const NewProjectPage = async () => {
    await requireAdmin()
    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">New project</h1>
            <ProjectForm />
        </div>
    )
}

export default NewProjectPage
