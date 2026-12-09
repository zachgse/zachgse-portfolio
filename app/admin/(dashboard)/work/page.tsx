import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { listWorkExperiences } from "@/db/queries"
import WorkTable from "@/components/admin/WorkTable"

export const metadata: Metadata = { title: "Work Experience" }

const WorkAdminPage = async () => {
    await requireAdmin()
    const items = await listWorkExperiences({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <WorkTable data={items} />
        </div>
    )
}

export default WorkAdminPage
