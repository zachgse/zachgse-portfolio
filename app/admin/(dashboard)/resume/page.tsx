import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { listResumes } from "@/db/queries"
import ResumeTable from "@/components/admin/ResumeTable"

export const metadata: Metadata = { title: "Resume" }

const ResumeAdminPage = async () => {
    await requireAdmin()
    const items = await listResumes()

    return (
        <div className="flex flex-col gap-4">
            <ResumeTable data={items} />
        </div>
    )
}

export default ResumeAdminPage
