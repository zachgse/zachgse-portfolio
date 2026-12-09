import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Book, Images, TvMinimalPlay } from "lucide-react";
import { ProjectType } from "@/utils/types";
import Button from "@/components/reusable/Button";
import { FaGithub } from "react-icons/fa";
import { canOptimizeImage } from "@/utils/site";

const ProjectSingleContent = ({project}:{project:ProjectType|null}) => {
    return (
        <>
            <Link href="/project" aria-label="Back to projects">
                <ArrowLeft size={20}/>
            </Link>
            <div className="flex md:flex-row flex-col gap-2">
                <div className="flex items-center gap-2">
                    <Book size={20}/>
                    <h1 className="font-bold text-2xl">{project?.name}</h1>
                </div>
                <div className="md:ms-auto flex gap-2">
                    {project?.preview_url && (
                    <a href={project.preview_url} target="_blank" rel="noopener noreferrer">
                        <Button type="primary">
                            <TvMinimalPlay size={16}/>
                            Preview
                        </Button>
                    </a>
                    )}
                    {project?.github_url && (
                        <a href={project.github_url} target="_blank" rel="noopener noreferrer">
                            <Button type="secondary" className="h-10 px-4">
                                <FaGithub size={16}/>
                                Github
                            </Button>
                        </a>
                    )}
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                {project?.tags.map((tag:{tag:string},index:number) => (
                    <div key={index} className="border border-gray-300 rounded-lg px-4 py-1 text-xs cursor-pointer hover:border-info hover:text-info">
                        {tag.tag}
                    </div>
                ))}
            </div>
            <p>{project?.description}</p>
            <div className="flex items-center gap-2">
                <Images size={20}/>
                <h2 className="font-bold text-2xl">Images</h2>
            </div>
            <div className="flex flex-wrap gap-4">
                {project?.images.map((image:{url:string},index:number) => (
                    <Image
                        key={index}
                        src={image.url}
                        alt={`${project.name} image ${index+1} preview`}
                        width={1600}
                        height={900}
                        sizes="(min-width: 1024px) 66vw, 100vw"
                        className="w-full h-auto"
                        priority={index === 0}
                        unoptimized={!canOptimizeImage(image.url)}
                    />
                ))}
            </div>
        </>
    )
}

export default ProjectSingleContent;
