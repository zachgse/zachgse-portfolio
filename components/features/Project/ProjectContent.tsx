import Link from "next/link";
import { formatDate } from "@/utils/helper";
import { Book, Folder } from "lucide-react";
import Pagination from "@/components/reusable/Pagination";
import { countProjects, listProjects } from "@/db/queries";

const PER_PAGE = 6;

const parsePage = (raw: string | string[] | undefined) => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value || !/^\d+$/.test(value)) return 1;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}

const ProjectContent = async({ page: rawPage }: { page?: string | string[] }) => {
    const total = await countProjects();
    const totalPage = Math.ceil(total / PER_PAGE);
    const page = Math.min(parsePage(rawPage), Math.max(totalPage, 1));
    const projects = totalPage > 0
        ? await listProjects({ limit: PER_PAGE, offset: (page - 1) * PER_PAGE })
        : [];

    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Folder size={20}/>
                <p className="font-bold text-2xl">Projects</p>
            </div>
            <div className="grid md:grid-cols-3 grid-cols-2 gap-4">
                {projects.length > 0 && (
                    projects.map((project) => (
                        <Link href={`/project/${project.slug}`} key={project.id}
                            className="col-span-1 border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg flex items-start gap-4 p-4 hover:border-info hover:text-info cursor-pointer">
                            <Book size={16} className="mt-1"/>
                            <div className="flex flex-col gap-1">
                                <p className="font-semibold">{project.name}</p>
                                <p className="text-gray-400 text-xs">Created on {formatDate(project.developed_at)}</p>
                            </div>
                        </Link>
                    ))
                )}
            </div>

            <Pagination page={page} totalPage={totalPage} total={total} perPage={PER_PAGE} label="projects"/>
        </div>
    )
}

export default ProjectContent;
