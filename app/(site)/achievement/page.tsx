import { Suspense } from "react";
import type { Metadata } from "next";
import Card from "@/components/reusable/Card";
import AchievementContent from "@/components/features/Achievement/AchievementContent";
import AchievementSkeleton from "@/components/skeleton/AchievementSkeleton";
import { pageMetadata } from "@/utils/site";

export const metadata: Metadata = pageMetadata({
    title: "Zach Estrella | Achievements",
    description: "Licenses and certifications earned by Zach Estrella, with issuers, dates and links to verify each credential.",
    path: "/achievement",
});

const Achievement = async({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) => {
    const { page } = await searchParams;
    return (
        // Below lg: fills the viewport above the h-20 Navbar (100dvh - 5rem navbar - 1.5rem top
        // padding - 1.5rem gap). -mb-14 trims the shell's pb-16 to 0.5rem so, with its mb-24,
        // the page ends exactly at the viewport bottom and does not scroll.
        // lg+: same height as the sticky sidebar card (100dvh minus its p-6). -mb-18 trims the
        // shell's lg:pb-24 down to 1.5rem so the bottom edge lines up with the sidebar.
        <Card className="h-[calc(100dvh-8rem)] -mb-14 lg:h-[calc(100dvh-3rem)] lg:-mb-18 flex flex-col">
            {/* key on the page so the skeleton shows between pages (see project/page.tsx). */}
            <Suspense key={String(page ?? "1")} fallback={<AchievementSkeleton/>}>
                <AchievementContent page={page}/>
            </Suspense>
        </Card>
    )
}

export default Achievement;