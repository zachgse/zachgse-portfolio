"use client"

import Link from "next/link"
import CountUp from "react-countup"
import clsx from "clsx"
import Card from "@/components/reusable/Card"
import { Award, Briefcase, ChartSpline, FileText, Folder, Lightbulb, Wrench, type LucideIcon } from "lucide-react"

export type DashboardCounts = {
    projects: { total: number; active: number }
    certifications: { total: number; active: number }
    resumes: { total: number; active: number }
    skills: { total: number; active: number }
    expertise: { total: number; active: number }
    work: { total: number; active: number }
}

type StatProps = {
    href: string
    icon: LucideIcon
    gradient: string
    value: number
    label: string
    caption: string
}

// Same card layout as the public CareerStats (icon + count side by side, label below),
// with one gradient per module and a link to its admin page.
const Stat = ({ href, icon: StatIcon, gradient, value, label, caption }: StatProps) => (
    <Link
        href={href}
        className="bg-[#f2f1f6] dark:bg-[#313131] min-w-0 rounded-lg flex flex-col gap-4 p-4 transition hover:brightness-95 dark:hover:brightness-110"
    >
        <div className="flex flex-nowrap items-center gap-3">
            <div className={clsx("shrink-0 text-white rounded-xl p-2 bg-linear-to-r", gradient)}>
                <StatIcon size={24} />
            </div>
            <CountUp start={0} end={value} duration={2.5} className="text-4xl font-bold leading-none" />
        </div>
        <div className="mt-auto min-w-0">
            <p className="text-sm font-semibold truncate">{label}</p>
            <p className="text-xs opacity-60 truncate">{caption}</p>
        </div>
    </Link>
)

const DashboardStats = ({ counts }: { counts: DashboardCounts }) => (
    <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
            <ChartSpline size={20} />
            <h1 className="font-bold text-2xl">Overview</h1>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Stat href="/admin/projects" icon={Folder} gradient="from-[#56ab2f] to-[#a8e063]"
                value={counts.projects.total} label="Projects" caption={`${counts.projects.active} active`} />
            <Stat href="/admin/certifications" icon={Award} gradient="from-[#ff4f74] to-[#ffdbdf]"
                value={counts.certifications.total} label="Certifications" caption={`${counts.certifications.active} active`} />
            <Stat href="/admin/resume" icon={FileText} gradient="from-[#0077b6] to-[#b6dce3]"
                value={counts.resumes.total} label="Resumes" caption={counts.resumes.active ? "1 current" : "None current"} />
            <Stat href="/admin/skills" icon={Wrench} gradient="from-[#f5b301] to-[#ffe797]"
                value={counts.skills.total} label="Skills" caption={`${counts.skills.active} active`} />
            <Stat href="/admin/expertise" icon={Lightbulb} gradient="from-[#7b2ff7] to-[#d5b8ff]"
                value={counts.expertise.total} label="Expertise" caption={`${counts.expertise.active} active`} />
            <Stat href="/admin/work" icon={Briefcase} gradient="from-[#f2709c] to-[#ff9472]"
                value={counts.work.total} label="Work Experience" caption={`${counts.work.active} active`} />
        </div>
    </Card>
)

export default DashboardStats
