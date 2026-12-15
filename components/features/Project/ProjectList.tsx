"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Book } from "lucide-react";
import { formatDate } from "@/utils/helper";
import Pagination from "@/components/reusable/Pagination";
import { ProjectType } from "@/utils/types";

const DESKTOP_PER_PAGE = 18;
// Space reserved below the grid on small screens (px): shell bottom (Navbar + gap), card padding, pagination.
const MOBILE_BOTTOM = 214;
const GAP = 16;
const MOBILE_COLS = 2;

type Item = Pick<ProjectType, "id" | "slug" | "name" | "developed_at">;

// Measures the real layout: how many rows of the tallest card fit between the grid's top and the reserved bottom.
const computePerPage = (grid: HTMLElement | null) => {
    if (window.matchMedia("(min-width: 768px)").matches) return DESKTOP_PER_PAGE;
    if (!grid) return MOBILE_COLS * 2;
    const rowHeight = Math.max(...Array.from(grid.children, (el) => el.getBoundingClientRect().height), 100);
    const available = window.innerHeight - MOBILE_BOTTOM - (grid.getBoundingClientRect().top + window.scrollY);
    const rows = Math.max(2, Math.floor((available + GAP) / (rowHeight + GAP)));
    return rows * MOBILE_COLS;
};

const parsePage = (value: string | null) => {
    if (!value || !/^\d+$/.test(value)) return 1;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 1 ? n : 1;
};

// Desktop: 18 per page. Small screens: only as many cards as fit the viewport height; the rest go to the next page.
const ProjectList = ({ projects }: { projects: Item[] }) => {
    const [perPage, setPerPage] = useState<number | null>(null);
    const params = useSearchParams();
    const gridRef = useRef<HTMLDivElement>(null);

    // perPage === null means "measure": the full page is rendered (invisible) and measured, then trimmed.
    useLayoutEffect(() => {
        if (perPage === null) setPerPage(computePerPage(gridRef.current));
    }, [perPage]);

    useEffect(() => {
        // Width only: mobile browsers fire resize when the address bar collapses while scrolling.
        let width = window.innerWidth;
        const onResize = () => {
            if (window.innerWidth === width) return;
            width = window.innerWidth;
            setPerPage(null);
        };
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);

    const size = perPage ?? DESKTOP_PER_PAGE;
    const total = projects.length;
    const totalPage = Math.ceil(total / size);
    const page = Math.min(parsePage(params.get("page")), Math.max(totalPage, 1));
    const visible = projects.slice((page - 1) * size, page * size);

    return (
        <>
            {/* Hidden until the viewport is measured, so small screens never flash the 18-card page. */}
            <div ref={gridRef} className={`grid grid-cols-2 md:grid-cols-3 auto-rows-fr gap-4 ${perPage === null ? "invisible" : ""}`}>
                {visible.map((project) => (
                    <Link href={`/project/${project.slug}`} key={project.id}
                        className="min-w-0 border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg flex items-start gap-4 p-4 hover:border-info hover:text-info cursor-pointer">
                        <Book size={16} className="mt-1 shrink-0"/>
                        <div className="flex flex-col gap-1 min-w-0">
                            <p className="font-semibold">{project.name}</p>
                            <p className="text-gray-400 text-xs">Created on {formatDate(project.developed_at)}</p>
                        </div>
                    </Link>
                ))}
            </div>
            <div className="mt-auto">
                <Pagination page={page} totalPage={totalPage} total={total} perPage={size} label="projects"/>
            </div>
        </>
    );
};

export default ProjectList;
