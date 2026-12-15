import { Folder } from "lucide-react";
import { listProjects } from "@/db/queries";
import ProjectList from "./ProjectList";

const ProjectContent = async() => {
    const projects = await listProjects();

    return (
        <div className="w-full flex-1 flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Folder size={20}/>
                <h1 className="font-bold text-2xl">Projects</h1>
            </div>
            <ProjectList projects={projects.map(({ id, slug, name, developed_at }) => ({ id, slug, name, developed_at }))}/>
        </div>
    )
}

export default ProjectContent;
