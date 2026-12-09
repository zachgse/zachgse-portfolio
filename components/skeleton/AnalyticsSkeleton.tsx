import Card from "@/components/reusable/Card"

const pulse = "animate-pulse rounded-lg bg-gray-200 dark:bg-[#313131]"

const AnalyticsSkeleton = () => (
    <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
            <div className={`${pulse} h-8 w-40`} />
            <div className={`${pulse} h-8 w-28`} />
        </div>
        <div className="grid grid-cols-2 gap-4">
            <div className={`${pulse} h-28`} />
            <div className={`${pulse} h-28`} />
        </div>
        <div className={`${pulse} h-56`} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={`${pulse} h-40`} />
            ))}
        </div>
    </Card>
)

export default AnalyticsSkeleton
