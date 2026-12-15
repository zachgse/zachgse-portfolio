import { Book, TvMinimalPlay } from "lucide-react";
import { ProjectType } from "@/utils/types";
import BackLink from "./BackLink";
import Button from "@/components/reusable/Button";
import { FaGithub } from "react-icons/fa";
import ProjectGallery from "./ProjectGallery";

const ProjectSingleContent = ({project}:{project:ProjectType}) => {
    return (
        <>
            <BackLink fallbackHref="/project" label="Back to projects"/>
            <div className="flex md:flex-row flex-col gap-3">
                <div className="flex items-center gap-2">
                    <Book size={20} className="shrink-0"/>
                    <h1 className="font-bold text-2xl">{project.name}</h1>
                </div>
                <div className="md:ms-auto flex gap-2">
                    {project.preview_url && (
                    <a href={project.preview_url} target="_blank" rel="noopener noreferrer">
                        <Button type="primary">
                            <TvMinimalPlay size={16}/>
                            Preview
                        </Button>
                    </a>
                    )}
                    {project.github_url && (
                        <a href={project.github_url} target="_blank" rel="noopener noreferrer">
                            <Button type="secondary" className="h-10 px-4">
                                <FaGithub size={16}/>
                                GitHub
                            </Button>
                        </a>
                    )}
                </div>
            </div>
            <p className="leading-relaxed">{project.description}</p>
            <ul aria-label="Built with" className="flex flex-wrap gap-2 mb-3">
                {project.tags.map((tag:{tag:string},index:number) => (
                    <li key={index} className="rounded-md bg-[#f2f1f6] dark:bg-[#313131] px-3 py-1 text-xs">
                        {tag.tag}
                    </li>
                ))}
            </ul>
            <ProjectGallery images={project.images} name={project.name}/>
        </>
    )
}

export default ProjectSingleContent;
