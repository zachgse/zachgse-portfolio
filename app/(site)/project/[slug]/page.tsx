import { Metadata } from "next";
import { notFound } from "next/navigation";
import Card from "@/components/reusable/Card";
import ProjectSingleContent from "@/components/features/Project/ProjectSingleContent";
import { getProjectBySlug, listProjects } from "@/db/queries";
import { pageMetadata, truncate } from "@/utils/site";

type Props = { params: Promise<{ slug: string }> };

// Pre-render every active project. New projects added later still render on demand (dynamicParams default).
export async function generateStaticParams() {
    try {
        const projects = await listProjects();
        return projects.map((project) => ({ slug: project.slug }));
    } catch (error) {
        console.error("generateStaticParams: could not load projects", error);
        return [];
    }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const project = await getProjectBySlug(slug);
    // Do not call notFound() here: it aborts SSR of the route shell. The page component does it.
    if (!project) return { title: "Zach Estrella | Page not found" };

    const base = pageMetadata({
        title: `Zach Estrella | ${project.name}`,
        description: truncate(project.description, 160),
        path: `/project/${project.slug}`,
    });
    const image = project.images[0]?.url;
    if (!image) return base; // keeps the default social image from pageMetadata

    return {
        ...base,
        openGraph: { ...base.openGraph, images: [{ url: image, alt: `${project.name} preview` }] },
        twitter: { ...base.twitter, images: [image] },
    };
}

const ProjectSlug = async({ params }: Props) => {
    const {slug} = await params;
    const project = await getProjectBySlug(slug);

    if (!project) notFound();

    return (
        // Same fixed height as ProjectSingleSkeleton (and the Achievement card): the content scrolls inside.
        <Card className="w-full flex flex-col h-[calc(100dvh-8rem)] -mb-14 lg:h-[calc(100dvh-3rem)] lg:-mb-18 overflow-hidden">
            <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto">
                <ProjectSingleContent project={project}/>
            </div>
        </Card>
    )
}

export default ProjectSlug;
