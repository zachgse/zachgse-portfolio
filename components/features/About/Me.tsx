import Image from "next/image";
import GradPic from "@/public/assets/img/grad.png"
import Button from "@/components/reusable/Button";
import { getProfile } from "@/db/queries";
import { Send } from "lucide-react";
import { canOptimizeImage } from "@/utils/site";

// Used until the profile row exists in the database.
const FALLBACK_NAME = "Zach Estrella";
const FALLBACK_EMAIL = "zachgabriel.estrella@gmail.com";

const Me = async() => {
    const profile = await getProfile();
    const name = profile?.name || FALLBACK_NAME;
    const email = profile?.email || FALLBACK_EMAIL;
    return (
        <>
            <div className="absolute -bottom-1 left-0 w-full">
                <div className="bg-white dark:bg-[#212121] w-full h-36 rounded-lg"/>
            </div>
            <div className="absolute bottom-32 md:left-20 left-12 w-20 h-20">
                {profile?.photo ? (
                    <Image src={profile.photo}
                        alt={name}
                        width={160}
                        height={160}
                        className="w-full h-full object-cover object-top scale-200 origin-top rounded-full border-2 border-white"
                        loading="eager"
                        unoptimized={!canOptimizeImage(profile.photo)}/>
                ) : (
                    <Image src={GradPic}
                        alt={name}
                        className="w-full h-full object-cover object-top scale-200 origin-top rounded-full border-2 border-white"
                        loading="eager"/>
                )}
            </div>
            <div className="absolute md:bottom-10 bottom-6 md:left-56 left-44 flex flex-col gap-2">
                <h1 className="font-bold text-2xl">{name}</h1>
                <a href={`mailto:${email}`}>
                    <Button type="primary">
                        <Send size={16}/>
                        Message
                    </Button>
                </a>
            </div>
        </>
    )
}

export default Me;
