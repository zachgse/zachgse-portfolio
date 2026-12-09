"use client"
import CountUp from "react-countup";
import Icon from "@/components/reusable/Icon";
import { Award, ChartSpline, Clock, Code, Folder } from "lucide-react";

type StatProps = {
    number: 1 | 2 | 3 | 4
    icon: React.ReactNode
    value: number
    unit?: string
    label: string
}

// Icon and value always sit side by side on one row (no wrapping). 2 cards per row below md,
// 4 from md up. On lg–xl the sidebar leaves each card only ~75–100px, so the icon, number,
// padding and gaps scale down there and return to full size on 2xl.
const Stat = ({ number, icon, value, unit, label }: StatProps) => (
    <div className="bg-[#f2f1f6] dark:bg-[#313131] col-span-2 md:col-span-1 min-w-0 rounded-lg flex flex-col gap-4 lg:gap-3 2xl:gap-4 p-4 lg:p-3 2xl:p-4">
        <div className="flex flex-nowrap items-center gap-3 lg:gap-1.5 xl:gap-2 2xl:gap-3">
            <Icon number={number} className="shrink-0 lg:p-1.5 2xl:p-2 [&_svg]:size-6 lg:[&_svg]:size-4 xl:[&_svg]:size-5 2xl:[&_svg]:size-6">
                {icon}
            </Icon>
            <div className="flex items-baseline gap-1 whitespace-nowrap">
                <CountUp start={0} end={value} duration={2.5} className="text-4xl lg:text-2xl xl:text-3xl 2xl:text-4xl font-bold leading-none"/>
                {unit && <p className="lg:text-xs xl:text-sm 2xl:text-base">{unit}</p>}
            </div>
        </div>
        <p className="text-sm lg:text-xs xl:text-sm font-semibold mt-auto truncate">{label}</p>
    </div>
)

const CareerStatsView = ({ certCount, projectCount, skillCount }: { certCount: number, projectCount: number, skillCount: number }) => {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <ChartSpline size={20}/>
                <h2 className="font-bold text-2xl">Career Stats</h2>
            </div>
            <div className="grid grid-cols-4 gap-4 lg:gap-2 2xl:gap-4">
                <Stat number={1} icon={<Clock size={24}/>} value={3} unit="yrs" label="Experience"/>
                <Stat number={2} icon={<Award size={24}/>} value={certCount} label="Certificates"/>
                <Stat number={3} icon={<Folder size={24}/>} value={projectCount} label="Projects"/>
                <Stat number={4} icon={<Code size={24}/>} value={skillCount} label="Technologies"/>
            </div>
        </div>
    )
}

export default CareerStatsView;
