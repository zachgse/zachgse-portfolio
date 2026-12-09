const AchievementSkeleton = () => {
    return  <div className="w-full flex flex-col gap-3 flex-1 min-h-0">
                <div className="flex items-center gap-2">
                    <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-40 h-8"/>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4 lg:gap-x-8 grid-rows-2 flex-1 min-h-0">
                    {Array.from({length:8}).map((a,index) => (
                        <div key={index} className={`${index >= 4 ? "hidden lg:block" : ""} bg-[#f2f1f6] dark:bg-[#313131] rounded-lg`}/>
                    ))}
                </div>
            </div>
}

export default AchievementSkeleton;
