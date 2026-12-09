import type { Metadata } from "next";
import Card from "@/components/reusable/Card";
import Banner from "@/components/features/Home/Banner";
import CareerStats from "@/components/features/Home/CareerStats";
import Skills from "@/components/features/Home/Skills";
import Expertise from "@/components/features/Home/Expertise";
import CareerSkeleton from "@/components/skeleton/CareerSkeleton";
import SectionSkeleton from "@/components/skeleton/SectionSkeleton";
import { Suspense } from "react";
import Contact from "@/components/features/Contact";
import { pageMetadata, siteDescription } from "@/utils/site";

export const metadata: Metadata = pageMetadata({
  title: "Zach Estrella | Portfolio",
  description: siteDescription,
  path: "/",
});

const Home = () => {
  return (
    // lg+: at least as tall as the sticky sidebar card (100dvh minus its p-6). -mb-18 trims the shell's
    // lg:pb-24 down to 1.5rem so the bottom edges line up with the sidebar.
    <div className="flex lg:flex-row flex-col gap-8 lg:min-h-[calc(100dvh-3rem)] lg:-mb-18">
      <h1 className="sr-only">Zach Estrella — Software Engineer Portfolio</h1>
      <div className="flex flex-col lg:w-2/3 gap-4"> 
        <Card className="relative text-white !p-0">          
          <Banner/>
        </Card>
        <Card>
          <Suspense fallback={<CareerSkeleton/>}>
            <CareerStats/>
          </Suspense>
        </Card>
      </div>
      {/* lg+: each card grows to share the column's height, with its content kept at the top */}
      <div className="flex flex-col gap-4 lg:w-1/3">
        <Card>
          <Suspense fallback={<SectionSkeleton rows={2} rowClassName="h-10"/>}>
            <Skills/>
          </Suspense>
        </Card>
        <Card>
          <Suspense fallback={<SectionSkeleton rows={4} rowClassName="h-12"/>}>
            <Expertise/>
          </Suspense>
        </Card>
        <Card>
          <Contact/>
        </Card>
      </div>
    </div>
  );
}

export default Home;