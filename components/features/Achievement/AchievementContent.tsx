import clsx from "clsx";
import { Award } from "lucide-react";
import AchievementCard from "./AchievementCard";
import Pagination from "@/components/reusable/Pagination";
import Error from "@/components/reusable/Error";
import { countCertifications, listCertifications } from "@/db/queries";

// Page size depends on the breakpoint: 2 cols x 2 rows below lg, 4 cols x 2 rows at lg+.
// The server cannot know the viewport, so it renders both slices of ?page=N and CSS
// shows the right one (no client JS, no layout shift).
const PER_PAGE_SM = 4;
const PER_PAGE_LG = 8;

const parsePage = (raw: string | string[] | undefined) => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value || !/^\d+$/.test(value)) return 1;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}

const AchievementContent = async({ page: rawPage }: { page?: string | string[] }) => {
    const total = await countCertifications();
    if (total === 0) return <Error/>

    const requested = parsePage(rawPage);
    const totalPageSm = Math.ceil(total / PER_PAGE_SM);
    const totalPageLg = Math.ceil(total / PER_PAGE_LG);
    const pageSm = Math.min(requested, totalPageSm);
    const pageLg = Math.min(requested, totalPageLg);

    // Index ranges [start, end) shown at each breakpoint; fetch the span covering both.
    const sm = { start: (pageSm - 1) * PER_PAGE_SM, end: Math.min(pageSm * PER_PAGE_SM, total) };
    const lg = { start: (pageLg - 1) * PER_PAGE_LG, end: Math.min(pageLg * PER_PAGE_LG, total) };
    const offset = Math.min(sm.start, lg.start);
    const fetched = await listCertifications({ limit: Math.max(sm.end, lg.end) - offset, offset });

    const achievements = fetched
        .map((achievement, i) => {
            const index = offset + i;
            const inSm = index >= sm.start && index < sm.end;
            const inLg = index >= lg.start && index < lg.end;
            return { achievement, inSm, inLg };
        })
        .filter(({ inSm, inLg }) => inSm || inLg);

    return (
        <div className="w-full flex-1 min-h-0 flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Award size={20}/>
                <h1 className="font-bold text-2xl">Licenses & Certifications</h1>
            </div>
            
            <div className="grid grid-cols-2 lg:grid-cols-4 grid-rows-[repeat(2,minmax(0,1fr))] gap-3 lg:gap-4 flex-1 min-h-0">
                {achievements.map(({ achievement, inSm, inLg }) => (
                    <AchievementCard key={achievement.id} achievement={achievement} className={clsx(
                        inSm ? "flex" : "hidden",
                        inLg ? "lg:flex" : "lg:hidden",
                    )}/>
                ))}
            </div>

            {/* lg:pr-14 keeps the Next button clear of the floating chat button, which now
                overlaps the card's bottom-right corner. */}
            <div className="mt-auto lg:pr-14">
                <div className="lg:hidden">
                    <Pagination page={pageSm} totalPage={totalPageSm} total={total} perPage={PER_PAGE_SM} label="certifications"/>
                </div>
                <div className="hidden lg:block">
                    <Pagination page={pageLg} totalPage={totalPageLg} total={total} perPage={PER_PAGE_LG} label="certifications"/>
                </div>
            </div>
        </div>
    )
}

export default AchievementContent;
