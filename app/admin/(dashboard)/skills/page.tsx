import type { Metadata } from "next"
import { requireAdmin } from "@/lib/auth"
import { listSkills } from "@/db/queries"
import SkillsTable from "@/components/admin/SkillsTable"

export const metadata: Metadata = { title: "Skills" }

const SkillsAdminPage = async () => {
    await requireAdmin()
    const items = await listSkills({ includeInactive: true })

    return (
        <div className="flex flex-col gap-4">
            <SkillsTable data={items} />
        </div>
    )
}

export default SkillsAdminPage
