import clsx from "clsx";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { formatDate } from "@/utils/helper";
import { canOptimizeImage } from "@/utils/site";
import { CertificationType } from "@/utils/types";

const AchievementCard = ({ achievement, className }: { achievement: CertificationType; className?: string }) => {
    return (
        <article className={clsx("group relative min-w-0 min-h-0 flex-col overflow-hidden border border-gray-300 dark:border-[#313131] dark:bg-[#313131] rounded-lg hover:border-info", className)}>
            <div className="relative flex-1 min-h-0 bg-[#f2f1f6] dark:bg-[#3d3d3d]">
                <Image
                    src={achievement.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 20vw, 45vw"
                    unoptimized={!canOptimizeImage(achievement.image)}
                    className="object-cover object-top"
                />
            </div>
            <div className="flex flex-col gap-1.5 p-3 xl:p-4">
                <h2 className="font-semibold text-sm xl:text-base line-clamp-2 min-h-[2lh]">
                    <a href={achievement.url} target="_blank" rel="noopener noreferrer" title={achievement.title} className="group-hover:text-info after:absolute after:inset-0 after:z-10">
                        {achievement.title}
                    </a>
                </h2>
                <p>
                    <span className="inline-block max-w-full truncate align-bottom rounded-md bg-[#f2f1f6] dark:bg-[#3d3d3d] px-2 py-0.5 text-xs">{achievement.issuer}</span>
                </p>
                <div className="flex items-center justify-between min-h-8">
                    <p className="text-gray-400 text-xs">{formatDate(achievement.achieved_at)}</p>
                    <span aria-hidden="true" className="p-2 rounded-md group-hover:bg-[#f2f1f6] group-hover:text-info dark:group-hover:bg-[#3d3d3d]">
                        <ExternalLink size={16}/>
                    </span>
                </div>
            </div>
        </article>
    );
};

export default AchievementCard;
