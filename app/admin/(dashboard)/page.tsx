import { Suspense } from "react"
import type { Metadata } from "next"
import { resolveRange } from "@/lib/analytics"
import AnalyticsPanel from "@/components/admin/AnalyticsPanel"
import AnalyticsSkeleton from "@/components/skeleton/AnalyticsSkeleton"
import { requireAdmin } from "@/lib/auth"
import {
    countCertifications,
    countExpertise,
    countProjects,
    countSkills,
    countWorkExperiences,
    listResumes,
} from "@/db/queries"
import DashboardStats from "@/components/admin/DashboardStats"
import ResyncChatbot from "@/components/admin/ResyncChatbot"

export const metadata: Metadata = { title: "Overview" }

const AdminOverviewPage = async ({ searchParams }: { searchParams: Promise<{ range?: string | string[] }> }) => {
    await requireAdmin()
    const range = resolveRange((await searchParams).range)
    const all = { includeInactive: true }
    const [
        projects, activeProjects,
        certs, activeCerts,
        resumes,
        skills, activeSkills,
        expertise, activeExpertise,
        work, activeWork,
    ] = await Promise.all([
        countProjects(all), countProjects(),
        countCertifications(all), countCertifications(),
        listResumes(),
        countSkills(all), countSkills(),
        countExpertise(all), countExpertise(),
        countWorkExperiences(all), countWorkExperiences(),
    ])

    return (
        <div className="flex flex-col gap-4">
            <DashboardStats
                counts={{
                    projects: { total: projects, active: activeProjects },
                    certifications: { total: certs, active: activeCerts },
                    resumes: { total: resumes.length, active: resumes.filter((r) => r.is_active).length },
                    skills: { total: skills, active: activeSkills },
                    expertise: { total: expertise, active: activeExpertise },
                    work: { total: work, active: activeWork },
                }}
            />
            <ResyncChatbot />
            <Suspense key={range} fallback={<AnalyticsSkeleton />}>
                <AnalyticsPanel range={range} />
            </Suspense>
        </div>
    )
}

export default AdminOverviewPage
