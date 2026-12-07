import { Metadata } from "next";
import Card from "@/components/reusable/Card";
import Error from "@/components/reusable/Error";
import ProjectSingleContent from "@/components/features/Project/ProjectSingleContent";
import { getProjectBySlug } from "@/db/queries";

export async function generateMetadata(
    { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
    const {slug} = await params;
    const format = slug.charAt(0).toUpperCase() + slug.slice(1);
    return {
        title: `Zach Estrella | ${format}`,
        description: `Project description of ${format} project`,
    };
}

const ProjectSlug = async({ params }: { params: Promise<{ slug: string }> }) => {
    const {slug} = await params;
    const project = await getProjectBySlug(slug);

    if (!project) return <Error/>

    return (
        <Card className="w-full flex flex-col gap-3">
            <ProjectSingleContent project={project}/>
        </Card>
    )
}

export default ProjectSlug;