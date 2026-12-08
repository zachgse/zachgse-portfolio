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
        // lg+: same height as the sticky sidebar card (100dvh minus its p-6). -mb-18 trims the
        // shell's lg:pb-24 down to 1.5rem so the bottom edge lines up with the sidebar.
        <Card className="h-full lg:h-[calc(100dvh-3rem)] lg:-mb-18 lg:flex lg:flex-col">
            <Suspense fallback={<AchievementSkeleton/>}>
                <AchievementContent page={page}/>
            </Suspense>
        </Card>
    )
}

export default Achievement;