import Card from "../reusable/Card";

// Same sizing as the Achievement card: below lg it ends at the viewport bottom (above the Navbar),
// at lg+ it matches the sticky sidebar card's height. The last block absorbs the leftover space.
const ProjectSingleSkeleton = () => {
    return (
        <Card className="w-full flex flex-col gap-3 h-[calc(100dvh-8rem)] -mb-14 lg:h-[calc(100dvh-3rem)] lg:-mb-18 overflow-hidden">
            <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-8 h-8 shrink-0"/>
            <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-40 h-8 shrink-0"/>
            <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-full max-w-[75ch] h-40 shrink-0"/>
            <div className="flex flex-wrap gap-2 shrink-0">
                {Array.from({length:12}).map((a,index)=>(
                    <div key={index} className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-16 h-8"/>
                ))}
            </div>
            <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-40 h-9 shrink-0"/>
            <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-full flex-1 min-h-0"/>
        </Card>
    )
}

export default ProjectSingleSkeleton;
