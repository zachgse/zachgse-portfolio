const block = "bg-[#f2f1f6] dark:bg-[#313131]";
const nameWidths = ["w-3/4", "w-1/2", "w-2/3"];

// Mirrors ProjectContent + ProjectList: header, then bordered cards with icon, name and date.
const ProjectAllSkeleton = () => {
    return (
        <div aria-hidden="true" className="w-full flex-1 flex flex-col gap-3 animate-pulse">
            <div className="flex items-center gap-2">
                <div className={`${block} size-5 rounded-md`}/>
                <div className={`${block} h-8 w-28 rounded-lg`}/>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 auto-rows-fr gap-4">
                {Array.from({ length: 9 }, (_, index) => (
                    <div key={index}
                        className={`min-w-0 border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg flex items-start gap-4 p-4 ${index >= 6 ? "max-md:hidden" : ""}`}>
                        <div className="size-4 mt-1 shrink-0 rounded bg-[#f2f1f6] dark:bg-[#3d3d3d]"/>
                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                            <div className="h-6 flex items-center">
                                <div className={`h-4 ${nameWidths[index % nameWidths.length]} rounded bg-[#f2f1f6] dark:bg-[#3d3d3d]`}/>
                            </div>
                            <div className="h-4 flex items-center">
                                <div className="h-3 w-full max-w-32 rounded bg-[#f2f1f6] dark:bg-[#3d3d3d]"/>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default ProjectAllSkeleton;
