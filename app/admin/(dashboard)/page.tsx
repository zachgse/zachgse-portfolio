import type { Metadata } from "next"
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

export const metadata: Metadata = { title: "Overview" }

const AdminOverviewPage = async () => {
    await requireAdmin()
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
    )
}

export default AdminOverviewPage
