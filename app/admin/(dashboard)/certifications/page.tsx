import type { Metadata } from "next"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth"
import { listCertifications } from "@/db/queries"
import { toggleCertificationActive } from "./actions"

export const metadata: Metadata = { title: "Certifications" }

const CertificationsAdminPage = async () => {
    await requireAdmin()
    const items = await listCertifications({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Certifications</h1>
                <Link href="/admin/certifications/new" className="btn btn-neutral btn-sm">
                    New certification
                </Link>
            </div>
            <div className="overflow-x-auto rounded-xl bg-white shadow-sm dark:bg-[#232323]">
                <table className="table text-gray-900 dark:text-gray-100">
                    <thead>
                        <tr className="text-gray-700 dark:text-gray-300">
                            <th>Title</th>
                            <th>Issuer</th>
                            <th>Achieved</th>
                            <th>Status</th>
                            <th>
                                <span className="sr-only">Actions</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.length === 0 && (
                            <tr>
                                <td colSpan={5} className="text-center text-gray-600 dark:text-gray-400">
                                    No certifications yet.
                                </td>
                            </tr>
                        )}
                        {items.map((c) => (
                            <tr key={c.id}>
                                <td className="font-medium">{c.title}</td>
                                <td>{c.issuer}</td>
                                <td>{c.achieved_at}</td>
                                <td>
                                    <span className={`badge ${c.is_active ? "badge-success" : "badge-ghost"}`}>
                                        {c.is_active ? "Active" : "Inactive"}
                                    </span>
                                </td>
                                <td>
                                    <div className="flex justify-end gap-2">
                                        <Link href={`/admin/certifications/${c.id}`} className="btn btn-xs">
                                            Edit
                                        </Link>
                                        <form action={toggleCertificationActive}>
                                            <input type="hidden" name="id" value={c.id} />
                                            <input type="hidden" name="active" value={String(!c.is_active)} />
                                            <button type="submit" className="btn btn-xs btn-outline">
                                                {c.is_active ? "Deactivate" : "Activate"}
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

export default CertificationsAdminPage
