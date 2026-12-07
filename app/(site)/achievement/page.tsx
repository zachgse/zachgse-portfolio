import { Suspense } from "react";
import type { Metadata } from "next";
import Card from "@/components/reusable/Card";
import AchievementContent from "@/components/features/Achievement/AchievementContent";
import AchievementSkeleton from "@/components/skeleton/AchievementSkeleton";

export const metadata: Metadata = {
    title: "Zach Estrella | Achievements",
    description: "Achievement section of Zach's Portfolio",
}; 

const Achievement = async({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) => {
    const { page } = await searchParams;
    return (
        <Card className="h-full">
            <Suspense fallback={<AchievementSkeleton/>}>
                <AchievementContent page={page}/>
            </Suspense>
        </Card>
    )
}

export default Achievement;