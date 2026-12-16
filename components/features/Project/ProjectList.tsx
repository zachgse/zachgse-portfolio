"use client";

import { useSearchParams } from "next/navigation";
import Pagination from "@/components/reusable/Pagination";
import ProjectCard, { type ProjectCardItem } from "./ProjectCard";

const PER_PAGE = 4;

const parsePage = (value: string | null) => {
    if (!value || !/^\d+$/.test(value)) return 1;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 1 ? n : 1;
};

const ProjectList = ({ projects }: { projects: ProjectCardItem[] }) => {
    const params = useSearchParams();

    const total = projects.length;
    const totalPage = Math.ceil(total / PER_PAGE);
    const page = Math.min(parsePage(params.get("page")), Math.max(totalPage, 1));
    const visible = projects.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    return (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 xl:flex-1 xl:min-h-0 xl:grid-rows-2">
                {visible.map((project) => <ProjectCard key={project.id} project={project}/>)}
            </div>
            <div className="mt-auto">
                <Pagination page={page} totalPage={totalPage} total={total} perPage={PER_PAGE} label="projects"/>
            </div>
        </>
    );
};

export default ProjectList;
