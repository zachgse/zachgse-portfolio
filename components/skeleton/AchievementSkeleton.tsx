const block = "bg-[#f2f1f6] dark:bg-[#313131]";
const inner = "rounded bg-[#f2f1f6] dark:bg-[#3d3d3d]";

const AchievementSkeleton = () => {
    return (
        <div aria-hidden="true" className="w-full flex-1 min-h-0 flex flex-col gap-3 animate-pulse">
            <div className="flex items-center gap-2">
                <div className={`${block} size-5 rounded-md`}/>
                <div className={`${block} h-8 w-56 rounded-lg`}/>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 grid-rows-[repeat(2,minmax(0,1fr))] gap-3 lg:gap-4 flex-1 min-h-0">
                {Array.from({ length: 8 }, (_, index) => (
                    <div key={index}
                        className={`${index >= 4 ? "hidden lg:flex" : "flex"} min-w-0 min-h-0 flex-col overflow-hidden border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg`}>
                        <div className="flex-1 min-h-0 bg-[#f2f1f6] dark:bg-[#3d3d3d]"/>
                        <div className="flex flex-col gap-1.5 p-3 xl:p-4">
                            <div className={`${inner} h-10 xl:h-12 w-3/4`}/>
                            <div className={`${inner} h-5 w-1/2`}/>
                            <div className={`${inner} h-8 w-20`}/>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default AchievementSkeleton;
