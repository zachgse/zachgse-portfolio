import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { listExpertise } from "@/db/queries"
import ExpertiseTable from "@/components/admin/ExpertiseTable"

export const metadata: Metadata = { title: "Expertise" }

const ExpertiseAdminPage = async () => {
    await requireAdmin()
    const items = await listExpertise({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <ExpertiseTable data={items} />
        </div>
    )
}

export default ExpertiseAdminPage
