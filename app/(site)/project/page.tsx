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

const Project = () => {
    return (
        // Below lg the card fills the screen down to just above the fixed Navbar:
        // 100dvh minus the shell's top padding (1.5rem), the Navbar (5rem) and a 1rem gap.
        // -mb-16 cancels the shell's pb-16 so only its mb-24 (Navbar + gap) remains.
        <Card className="flex flex-col max-lg:min-h-[calc(100dvh-7.5rem)] max-lg:-mb-16">
            {/* Paging happens on the client (?page=N), so there is no per-page server fetch. */}
            <Suspense fallback={<ProjectAllSkeleton/>}>
                <ProjectContent/>
            </Suspense>
        </Card>
    )
}

export default Project;