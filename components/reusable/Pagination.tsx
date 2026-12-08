import clsx from "clsx";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationProps = {
    page: number;
    totalPage: number;
    total: number;
    perPage: number;
    /** Plural noun for the summary line, e.g. "projects". */
    label: string;
};

const base = "h-9 min-w-9 px-3 flex items-center justify-center gap-1 rounded-lg border text-sm font-medium transition-colors";
const idle = "border-gray-300 text-gray-700 hover:border-info hover:text-info dark:border-[#313131] dark:bg-[#313131] dark:text-gray-200 dark:hover:border-info dark:hover:text-info";
const disabled = "border-gray-200 text-gray-300 cursor-not-allowed dark:border-[#2a2a2a] dark:text-gray-600";

const Pagination = ({ page, totalPage, total, perPage, label }: PaginationProps) => {
    if (totalPage <= 1) return null;

    const from = (page - 1) * perPage + 1;
    const to = Math.min(page * perPage, total);

    return (
        <nav aria-label="Pagination" className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
            <p className="text-sm text-gray-500 dark:text-gray-400">
                Showing <span className="font-semibold text-black dark:text-white">{from === to ? from : `${from}–${to}`}</span> of{" "}
                <span className="font-semibold text-black dark:text-white">{total}</span> {label}
            </p>

            <div className="flex items-center gap-2">
                {page > 1 ? (
                    <Link href={`?page=${page - 1}`} aria-label="Previous page" className={clsx(base, idle)}>
                        <ChevronLeft size={16}/>
                        <span className="hidden sm:inline">Prev</span>
                    </Link>
                ) : (
                    <span aria-disabled="true" className={clsx(base, disabled)}>
                        <ChevronLeft size={16}/>
                        <span className="hidden sm:inline">Prev</span>
                    </span>
                )}

                {Array.from({ length: totalPage }, (_, index) => {
                    const n = index + 1;
                    const current = n === page;
                    return (
                        <Link key={n} href={`?page=${n}`}
                            aria-label={`Page ${n}`}
                            aria-current={current ? "page" : undefined}
                            className={clsx(base, current ? "border-info bg-info text-white pointer-events-none" : idle)}>
                            {n}
                        </Link>
                    );
                })}

                {page < totalPage ? (
                    <Link href={`?page=${page + 1}`} aria-label="Next page" className={clsx(base, idle)}>
                        <span className="hidden sm:inline">Next</span>
                        <ChevronRight size={16}/>
                    </Link>
                ) : (
                    <span aria-disabled="true" className={clsx(base, disabled)}>
                        <span className="hidden sm:inline">Next</span>
                        <ChevronRight size={16}/>
                    </span>
                )}
            </div>
        </nav>
    );
}

export default Pagination;
