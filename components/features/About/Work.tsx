import { BriefcaseBusiness, Calendar } from "lucide-react";
import Image from "next/image";
import { listWorkExperiences } from "@/db/queries";
import { canOptimizeImage } from "@/utils/site";

// "YYYY-MM-DD" -> "Aug 2022". Parsed in UTC so the month never shifts with the server timezone.
const formatMonth = (date: string) =>
    new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", timeZone: "UTC" });

const Work = async() => {
    const items = await listWorkExperiences();
    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <BriefcaseBusiness size={20}/>
                <h2 className="font-bold text-2xl">Work Experience</h2>
            </div>
            {items.length === 0 && <p className="text-sm">No work experience to show yet.</p>}
            {items.map((item) => (
                <div key={item.id} className="flex gap-4">
                    <Image src={item.logo} alt={`${item.company} logo`} width={64} height={64} sizes="64px" className="w-16 h-16" unoptimized={!canOptimizeImage(item.logo)}/>
                    <div className="flex flex-col gap-1">
                        <p className="font-semibold">{item.role}</p>
                        <p className="text-xs font-semibold">{item.company}</p>
                        <p className="text-gray-400 text-xs dark:text-white flex items-center gap-1">
                            <Calendar size={12}/>
                            {formatMonth(item.started_at)} - {item.ended_at ? formatMonth(item.ended_at) : "Present"}
                        </p>
                    </div>
                </div>
            ))}
        </div>
    )
}

export default Work;
