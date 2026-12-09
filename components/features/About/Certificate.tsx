import Image from "next/image";
import Link from "next/link";
import { canOptimizeImage } from "@/utils/site";
import Button from "@/components/reusable/Button";
import { formatDate } from "@/utils/helper";
import { Award, Calendar, ExternalLink } from "lucide-react";
import { listCertifications } from "@/db/queries";

const Certificate = async() => {
    // Fetch more than can fit; the list below shows only as many as fit the card's height.
    const certificates = await listCertifications({ limit: 10 })

    return (
        <div className="w-full flex flex-col gap-3 lg:flex-1 lg:min-h-0">
            <div className="flex items-center gap-2">
                <Award size={20}/>
                <h2 className="font-bold text-2xl">Certifications</h2>
            </div>
            {/* lg+: the list takes the card's leftover height without adding any (basis-0, min-h-0).
                Items that don't fit wrap into a second column, which overflow-hidden clips, so only whole items show.
                Below lg there is no sidebar height to match, so show the first 3. */}
            <div className="flex flex-col gap-8 lg:flex-1 lg:basis-0 lg:min-h-0 lg:flex-wrap lg:content-start lg:gap-x-8 lg:overflow-hidden max-lg:[&>*:nth-child(n+4)]:hidden">
                {certificates.map((certificate) => (
                <div key={certificate.id} className="w-full flex gap-4">
                    <div className="flex flex-1 gap-4">
                        <Image src={certificate.icon} alt={`${certificate.issuer} icon`} width={64} height={64} sizes="64px" className="w-16 h-16" unoptimized={!canOptimizeImage(certificate.icon)}/>
                        <div className="flex flex-col gap-1">
                            <p className="font-semibold">{certificate.title}</p>
                            <p className="text-xs font-semibold">{certificate.issuer}</p>
                            <p className="text-gray-400 dark:text-white text-xs flex items-center gap-1">
                                <Calendar size={12}/>
                                {formatDate(certificate.achieved_at)}
                            </p>
                        </div>
                    </div>
                    <a href={certificate.url} className="ml-auto">
                        <Button type="secondary">
                            <ExternalLink size={12}/>
                            Show Credentials
                        </Button>
                    </a>
                </div>
                ))}
            </div>
            <div className="flex flex-col">
                <Link href="/achievement" className="text-center text-info cursor-pointer text-sm hover:underline flex items-center justify-center gap-1">
                    <ExternalLink size={16}/>
                    Show all licenses and certifications
                </Link>
            </div>
        </div>
    )
}

export default Certificate;