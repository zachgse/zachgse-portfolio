import Image from "next/image";
import Link from "next/link";
import { ImageOff, TvMinimalPlay } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { formatDate } from "@/utils/helper";
import { canOptimizeImage } from "@/utils/site";
import { ProjectType } from "@/utils/types";

export type ProjectCardItem = Pick<ProjectType, "id" | "slug" | "name" | "developed_at" | "description" | "tags" | "preview_url" | "github_url"> & {
    image: string | null;
};

const MAX_TAGS = 3;
const iconLink = "relative z-10 p-2 rounded-md hover:bg-[#f2f1f6] hover:text-info dark:hover:bg-[#3d3d3d]";

const ProjectCard = ({ project }: { project: ProjectCardItem }) => {
    const hidden = project.tags.length - MAX_TAGS;

    return (
        <article className="group relative min-w-0 flex flex-col overflow-hidden border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg hover:border-info">
            <div className="relative aspect-video xl:aspect-auto xl:flex-1 xl:min-h-0 bg-[#f2f1f6] dark:bg-[#3d3d3d]">
                {project.image ? (
                    <Image
                        src={project.image}
                        alt=""
                        fill
                        sizes="(min-width: 1280px) 30vw, (min-width: 768px) 40vw, 100vw"
                        unoptimized={!canOptimizeImage(project.image)}
                        className="object-cover object-top"
                    />
                ) : (
                    <ImageOff size={28} aria-hidden="true" className="absolute inset-0 m-auto text-gray-400"/>
                )}
            </div>
            <div className="flex flex-1 xl:flex-none flex-col gap-2 p-4">
                <h2 className="font-semibold">
                    <Link href={`/project/${project.slug}`} className="group-hover:text-info after:absolute after:inset-0">
                        {project.name}
                    </Link>
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2">{project.description}</p>
                {project.tags.length > 0 && (
                    <ul aria-label="Built with" className="flex flex-wrap gap-1.5">
                        {project.tags.slice(0, MAX_TAGS).map(({ tag }, index) => (
                            <li key={index} className="rounded-md bg-[#f2f1f6] dark:bg-[#3d3d3d] px-2 py-0.5 text-xs">{tag}</li>
                        ))}
                        {hidden > 0 && <li className="px-1 py-0.5 text-xs text-gray-400">+{hidden}</li>}
                    </ul>
                )}
                <div className="mt-auto flex items-center justify-between min-h-8">
                    <p className="text-gray-400 text-xs">{formatDate(project.developed_at)}</p>
                    <div className="flex items-center">
                        {project.preview_url && (
                            <a href={project.preview_url} target="_blank" rel="noopener noreferrer" className={iconLink} title="Live preview" aria-label={`${project.name} live preview`}>
                                <TvMinimalPlay size={16}/>
                            </a>
                        )}
                        {project.github_url && (
                            <a href={project.github_url} target="_blank" rel="noopener noreferrer" className={iconLink} title="Source code" aria-label={`${project.name} source code`}>
                                <FaGithub size={16}/>
                            </a>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
};

export default ProjectCard;
