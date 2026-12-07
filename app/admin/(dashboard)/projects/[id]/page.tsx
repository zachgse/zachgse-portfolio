import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { requireAdmin } from "@/lib/auth"
import { getProjectById } from "@/db/queries"
import ProjectForm from "@/components/admin/ProjectForm"

export const metadata: Metadata = { title: "Edit project" }

const EditProjectPage = async ({ params }: { params: Promise<{ id: string }> }) => {
    await requireAdmin()
    const { id: rawId } = await params
    if (!/^\d{1,15}$/.test(rawId)) notFound()
    const id = Number(rawId)
    const project = await getProjectById(id)
    if (!project) notFound()

    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Edit project</h1>
            <ProjectForm
                id={project.id}
                initial={{
                    name: project.name,
                    slug: project.slug,
                    description: project.description,
                    tags: project.tags.map(({ tag }) => ({ tag })),
                    images: project.images.map(({ url }) => ({ url })),
                    preview_url: project.preview_url ?? "",
                    github_url: project.github_url ?? "",
                    developed_at: project.developed_at,
                    is_active: project.is_active,
                }}
            />
        </div>
    )
}

export default EditProjectPage
