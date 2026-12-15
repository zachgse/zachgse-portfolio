import { Metadata } from "next";
import ProjectContent from "@/components/features/Project/ProjectContent";
import Card from "@/components/reusable/Card";
import { Suspense } from "react";
import ProjectAllSkeleton from "@/components/skeleton/ProjectAllSkeleton";
import { pageMetadata } from "@/utils/site";

export const metadata: Metadata = pageMetadata({
    title: "Zach Estrella | Projects",
    description: "Browse the web and AI-powered projects built by Zach Estrella, with tech stacks, screenshots, live previews and source code links.",
    path: "/project",
});

const Project = async({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) => {
    const { page } = await searchParams;
    return (
        // Below lg the card fills the screen down to just above the fixed Navbar:
        // 100dvh minus the shell's top padding (1.5rem), the Navbar (5rem) and a 1rem gap.
        // -mb-16 cancels the shell's pb-16 so only its mb-24 (Navbar + gap) remains.
        <Card className="flex flex-col max-lg:min-h-[calc(100dvh-7.5rem)] max-lg:-mb-16">
            {/* key on the page: without it React keeps the old content while the next page loads
                (navigation runs in a transition) and the fallback never shows. */}
            <Suspense key={String(page ?? "1")} fallback={<ProjectAllSkeleton/>}>
                <ProjectContent page={page}/>
            </Suspense>
        </Card>
    )
}

export default Project;