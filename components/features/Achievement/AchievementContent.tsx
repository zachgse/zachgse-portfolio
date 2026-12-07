import clsx from "clsx";
import Link from "next/link";
import Button from "@/components/reusable/Button";
import { formatDate } from "@/utils/helper";
import { ArrowLeft, ArrowRight, Award, Calendar, ExternalLink } from "lucide-react";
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
        <div className="w-full h-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Award size={20}/>
                <p className="font-bold text-2xl">Licenses & Certifications</p>
            </div>
            
            <div className="grid md:grid-cols-4 grid-cols-2 gap-8">
                {achievements.map((achievement) => (
                    <div key={achievement.id} className="lg:col-span-1 md:col-span-2 col-span-4 flex flex-col gap-2 text-center group">
                        <div className="border border-gray-300 dark:border-[#212121] relative overflow-hidden rounded-lg">
                            <img src={achievement.image} alt={`${achievement.title} certificate preview`} className="w-full h-60 rounded-lg"/>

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

            <div className="flex gap-2 items-center mt-auto">
                {page > 1 && 
                <Link href={`?page=${page - 1}`} aria-label="Previous page" className="text-blue-500">
                    <ArrowLeft size={16}/>
                </Link>
                }
                {Array.from({length:totalPage}).map((_, index:number) => (
                    <Link key={index} href={`?page=${index + 1}`}
                        className={clsx("text-lg",
                            page == index + 1 ? "text-blue-500 underline font-semibold" : "text-blue-400"
                        )}>
                        {index+1}
                    </Link>
                ))}
                {page < totalPage && 
                <Link href={`?page=${page + 1}`} aria-label="Next page" className="text-blue-500">
                    <ArrowRight size={16}/>
                </Link>
                }
            </div>
        </div>
    )
}

export default AchievementContent;
