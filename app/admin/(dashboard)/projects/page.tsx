import type { Metadata } from "next"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth"
import { listProjects } from "@/db/queries"
import { toggleProjectActive } from "./actions"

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
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm dark:bg-[#232323]">
                <table className="table text-gray-900 dark:text-gray-100">
                    <thead>
                        <tr className="text-gray-700 dark:text-gray-300">
                            <th>Name</th>
                            <th>Slug</th>
                            <th>Developed</th>
                            <th>Status</th>
                            <th>
                                <span className="sr-only">Actions</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {projects.length === 0 && (
                            <tr>
                                <td colSpan={5} className="text-center text-gray-600 dark:text-gray-400">
                                    No projects yet.
                                </td>
                            </tr>
                        )}
                        {projects.map((p) => (
                            <tr key={p.id}>
                                <td className="font-medium">{p.name}</td>
                                <td>{p.slug}</td>
                                <td>{p.developed_at}</td>
                                <td>
                                    <span className={`badge ${p.is_active ? "badge-success" : "badge-ghost"}`}>
                                        {p.is_active ? "Active" : "Inactive"}
                                    </span>
                                </td>
                                <td>
                                    <div className="flex justify-end gap-2">
                                        <Link href={`/admin/projects/${p.id}`} className="btn btn-xs">
                                            Edit
                                        </Link>
                                        <form action={toggleProjectActive}>
                                            <input type="hidden" name="id" value={p.id} />
                                            <input type="hidden" name="active" value={String(!p.is_active)} />
                                            <button type="submit" className="btn btn-xs btn-outline">
                                                {p.is_active ? "Deactivate" : "Activate"}
                                            </button>
                                        </form>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export default ProjectsAdminPage
