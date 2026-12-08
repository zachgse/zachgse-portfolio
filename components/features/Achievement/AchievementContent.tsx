import Link from "next/link";
import Button from "@/components/reusable/Button";
import { formatDate } from "@/utils/helper";
import { Award, Calendar, ExternalLink } from "lucide-react";
import Pagination from "@/components/reusable/Pagination";
import Error from "@/components/reusable/Error";
import { countCertifications, listCertifications } from "@/db/queries";

const PER_PAGE = 8;

const parsePage = (raw: string | string[] | undefined) => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value || !/^\d+$/.test(value)) return 1;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}

const AchievementContent = async({ page: rawPage }: { page?: string | string[] }) => {
    const total = await countCertifications();
    const totalPage = Math.ceil(total / PER_PAGE);

    if (totalPage === 0) return <Error/>

    const page = Math.min(parsePage(rawPage), totalPage);
    const achievements = await listCertifications({ limit: PER_PAGE, offset: (page - 1) * PER_PAGE });

    return (
        <div className="w-full h-full lg:flex-1 lg:min-h-0 flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Award size={20}/>
                <p className="font-bold text-2xl">Licenses & Certifications</p>
            </div>
            
            {/* lg+: the card has a fixed height, so the rows sit closer together to fit it. */}
            <div className="grid grid-cols-4 gap-8 lg:gap-y-4">
                {achievements.map((achievement) => (
                    <div key={achievement.id} className="md:col-span-1 col-span-2 flex flex-col gap-2 text-center group">
                        <div className="border border-gray-300 dark:border-[#212121] relative overflow-hidden rounded-lg">
                            <img src={achievement.image} alt={`${achievement.title} certificate preview`} className="w-full h-40 rounded-lg"/>

                            <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                            <div className="relative bottom-8 flex items-center justify-center text-white px-3 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                <Link href={achievement.url} target="_blank">
                                    <Button type="tertiary" className="w-fit">
                                        <ExternalLink size={12}/>
                                        Show Credential
                                    </Button>
                                </Link>
                            </div>
                        </div>
                        <div className="flex flex-col text-black dark:text-white">
                            <p className="font-bold">{achievement.title}</p>
                            <p>{achievement.issuer}</p>
                        </div>
                        
                        <div className="flex items-center justify-center gap-1 text-gray-400 dark:text-white text-sm">
                            <Calendar size={12}/>
                            {formatDate(achievement.achieved_at)}
                        </div>
                    </div>
                ))}
            </div>

            {/* lg:pr-14 keeps the Next button clear of the floating chat button, which now
                overlaps the card's bottom-right corner. */}
            <div className="mt-auto lg:pr-14">
                <Pagination page={page} totalPage={totalPage} total={total} perPage={PER_PAGE} label="certifications"/>
            </div>
        </div>
    )
}

export default AchievementContent;
