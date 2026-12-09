import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import { canOptimizeImage } from "@/utils/site";
import Button from "@/components/reusable/Button";
import { formatDate } from "@/utils/helper";
import { Award, Calendar, ExternalLink } from "lucide-react";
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
            
            {/* 2 columns below lg, 4 at lg+, always 2 rows that share the card's fixed height.
                Each row is 4 tracks (image | title | issuer | date) and every card spans them
                as a subgrid, so titles, issuers and dates line up across a row whatever their
                length; the image track takes whatever height the text leaves. */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 lg:gap-x-8 gap-y-1 grid-rows-[repeat(2,minmax(0,1fr)_auto_auto_auto)] flex-1 min-h-0">
                {achievements.map(({ achievement, inSm, inLg }) => (
                    <div key={achievement.id} className={clsx(
                        "row-span-4 grid-rows-subgrid text-center group min-h-0",
                        inSm ? "grid" : "hidden",
                        inLg ? "lg:grid" : "lg:hidden",
                    )}>
                        <div className="border border-gray-300 dark:border-[#212121] relative overflow-hidden rounded-lg min-h-0 mb-1">
                            <Image src={achievement.image} alt={`${achievement.title} certificate preview`} fill sizes="(min-width: 1024px) 20vw, 45vw" className="object-cover rounded-lg" unoptimized={!canOptimizeImage(achievement.image)}/>

                            <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                            <div className="absolute bottom-2 inset-x-0 flex items-center justify-center text-white px-3 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <Link href={achievement.url} target="_blank" rel="noopener noreferrer">
                                    <Button type="tertiary" className="w-fit">
                                        <ExternalLink size={12}/>
                                        Show Credential
                                    </Button>
                                </Link>
                            </div>
                        </div>
                        <p className="font-bold text-black dark:text-white">{achievement.title}</p>
                        <p className="text-black dark:text-white">{achievement.issuer}</p>

                        {/* pb-3 spaces the two rows apart (the grid's own row gap is the small
                            gap between a card's tracks). */}
                        <div className="flex items-start justify-center gap-1 text-gray-400 dark:text-white text-sm pb-3">
                            <Calendar size={12}/>
                            {formatDate(achievement.achieved_at)}
                        </div>
                    </div>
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
