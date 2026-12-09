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
        <div className="w-full flex-1 flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Folder size={20}/>
                <h1 className="font-bold text-2xl">Projects</h1>
            </div>
            <div className="grid md:grid-cols-3 md:auto-rows-fr grid-cols-2 gap-4">
                {projects.map((project) => (
                    <Link href={`/project/${project.slug}`} key={project.id}
                        className="col-span-1 border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg flex items-start gap-4 p-4 hover:border-info hover:text-info cursor-pointer">
                        <Book size={16} className="mt-1"/>
                        <div className="flex flex-col gap-1">
                            <p className="font-semibold">{project.name}</p>
                            <p className="text-gray-400 text-xs">Created on {formatDate(project.developed_at)}</p>
                        </div>
                    </Link>
                ))}
                {/* md+: invisible placeholders fill a short last page up to PER_PAGE slots,
                    so the card keeps the full page's height (same markup = same row height). */}
                {totalPage > 1 && Array.from({ length: PER_PAGE - projects.length }, (_, i) => (
                    <div key={`placeholder-${i}`} aria-hidden="true"
                        className="invisible hidden md:flex col-span-1 border rounded-lg items-start gap-4 p-4">
                        <Book size={16} className="mt-1"/>
                        <div className="flex flex-col gap-1">
                            <p className="font-semibold">&nbsp;</p>
                            <p className="text-xs">&nbsp;</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-auto">
                <Pagination page={page} totalPage={totalPage} total={total} perPage={PER_PAGE} label="projects"/>
            </div>
        </div>
    )
}

export default ProjectContent;
