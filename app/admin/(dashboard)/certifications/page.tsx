import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { listCertifications } from "@/db/queries"
import CertificationsTable from "@/components/admin/CertificationsTable"

export const metadata: Metadata = { title: "Certifications" }

const CertificationsAdminPage = async () => {
    await requireAdmin()
    const items = await listCertifications({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <CertificationsTable data={items} />
        </div>
    )
}

export default CertificationsAdminPage
