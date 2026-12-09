import type { Metadata } from "next";
import Card from "@/components/reusable/Card";
import Contact from "@/components/features/Contact";
import Me from "@/components/features/About/Me";
import Description from "@/components/features/About/Description";
import Certificate from "@/components/features/About/Certificate";
import Education from "@/components/features/About/Education";
import Work from "@/components/features/About/Work";
import GitHub from "@/components/features/About/GitHub";
import AboutSkeleton from "@/components/skeleton/AboutSkeleton";
import SectionSkeleton from "@/components/skeleton/SectionSkeleton";
import { Suspense } from "react";
import { pageMetadata } from "@/utils/site";

export const metadata: Metadata = pageMetadata({
    title: "Zach Estrella | About",
    description: "Learn about Zach Estrella: a software engineer with backend, frontend and AI integration experience, his education, work history and certifications.",
    path: "/about",
});

const About = () => {
    return (
        // lg+: at least as tall as the sticky sidebar card (100dvh minus its p-6), and the
        // Certifications card in the main column grows to fill it. -mb-18 trims the shell's lg:pb-24 down to 1.5rem so the
        // bottom edges line up with the sidebar.
        <div className="flex lg:flex-row flex-col gap-8 lg:min-h-[calc(100dvh-3rem)] lg:-mb-18">
            <div className="flex flex-col lg:w-2/3 gap-4"> 
                <Card className="relative w-full h-60 !bg-black">
                    <Suspense fallback={null}>
                        <Me/>
                    </Suspense>
                </Card>
                <Card>
                    <Suspense fallback={<SectionSkeleton rows={1} rowClassName="h-16"/>}>
                        <Description/>
                    </Suspense>
                </Card>
                {/* lg+: flex column so the Certifications list can fill the leftover height and clip what doesn't fit */}
                <Card className="lg:flex-1 lg:flex lg:flex-col lg:min-h-0">
                    <Suspense fallback={<AboutSkeleton/>}>
                        <Certificate/>
                    </Suspense> 
                </Card>
            </div>
            <div className="flex flex-col gap-4 lg:w-1/3">
                <Card>
                    <Education/>
                </Card>
                <Card>
                    <Suspense fallback={<SectionSkeleton rows={1} rowClassName="h-16"/>}>
                        <Work/>
                    </Suspense>
                </Card>
                <Card>
                    <Suspense fallback={<SectionSkeleton rows={1} rowClassName="h-28"/>}>
                        <GitHub/>
                    </Suspense>
                </Card>
                <Card>
                    <Contact/>
                </Card>
            </div>
        </div>
    );
}

export default About;