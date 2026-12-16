const block = "bg-[#f2f1f6] dark:bg-[#313131]";
const inner = "rounded bg-[#f2f1f6] dark:bg-[#3d3d3d]";

const ProjectAllSkeleton = () => {
    return (
        <div aria-hidden="true" className="w-full flex-1 xl:min-h-0 flex flex-col gap-3 animate-pulse">
            <div className="flex items-center gap-2">
                <div className={`${block} size-5 rounded-md`}/>
                <div className={`${block} h-8 w-28 rounded-lg`}/>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:flex-1 xl:min-h-0 xl:grid-rows-2">
                {Array.from({ length: 4 }, (_, index) => (
                    <div key={index}
                        className={`min-w-0 flex flex-col overflow-hidden border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg`}>
                        <div className="aspect-video xl:aspect-auto xl:flex-1 xl:min-h-0 bg-[#f2f1f6] dark:bg-[#3d3d3d]"/>
                        <div className="flex flex-col gap-2 p-4">
                            <div className={`${inner} h-6 w-1/2`}/>
                            <div className={`${inner} h-10 w-full`}/>
                            <div className={`${inner} h-5 w-2/3`}/>
                            <div className={`${inner} h-8 w-24`}/>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default ProjectAllSkeleton;
