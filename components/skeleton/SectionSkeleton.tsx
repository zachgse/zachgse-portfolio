// Generic Suspense fallback for a card section: a heading bar plus `rows` content blocks.
const SectionSkeleton = ({ rows = 2, rowClassName = "h-10" }: { rows?: number, rowClassName?: string }) => {
    return  <div className="flex flex-col gap-3">
                <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-40 h-8"/>
                {Array.from({length:rows}).map((a,index) => (
                    <div key={index} className={`bg-[#f2f1f6] dark:bg-[#313131] rounded-lg w-full ${rowClassName}`}/>
                ))}
            </div>
}

export default SectionSkeleton;
