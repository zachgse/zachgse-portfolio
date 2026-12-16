import { Metadata } from "next";
import ProjectContent from "@/components/features/Project/ProjectContent";
import Card from "@/components/reusable/Card";
import { Suspense } from "react";
import GitHub from "@/components/features/Project/GitHub";
import ProjectAllSkeleton from "@/components/skeleton/ProjectAllSkeleton";
import SectionSkeleton from "@/components/skeleton/SectionSkeleton";
import { pageMetadata } from "@/utils/site";

export const metadata: Metadata = pageMetadata({
    title: "Zach Estrella | Projects",
    description: "Browse the web and AI-powered projects built by Zach Estrella, with tech stacks, screenshots, live previews and source code links.",
    path: "/project",
});

const Project = () => {
    return (
        // -mb-16 cancels the shell's pb-16 below lg, so only its mb-24 (Navbar + gap) remains.
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start max-lg:-mb-16 xl:-mb-18">
            <Card className="flex flex-col min-w-0 xl:col-span-2 xl:h-[calc(100dvh-3rem)] xl:min-h-[44rem]">
                {/* Paging happens on the client (?page=N), so there is no per-page server fetch. */}
                <Suspense fallback={<ProjectAllSkeleton/>}>
                    <ProjectContent/>
                </Suspense>
            </Card>
            <Card className="min-w-0">
                <Suspense fallback={<SectionSkeleton rows={1} rowClassName="h-28"/>}>
                    <GitHub/>
                </Suspense>
            </Card>
        </div>
    )
}

export default Project;