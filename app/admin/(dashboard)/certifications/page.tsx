import type { Metadata } from "next"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth"
import { listCertifications } from "@/db/queries"
import CertificationsTable from "@/components/admin/CertificationsTable"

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
            <CertificationsTable data={items} />
        </div>
    )
}

export default CertificationsAdminPage
