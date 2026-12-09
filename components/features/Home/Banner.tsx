"use client"
import { Typewriter } from 'react-simple-typewriter'
import { Calendar } from 'lucide-react'
import BannerImg from "@/public/assets/img/banner.jpg";
import Image from 'next/image';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
// The date is only known on the client: the page is prerendered, so a server date would be stale.
const getDate = () => new Date().toUTCString().split(" ").slice(0, 4).join(" ");

const Banner = () => {
    const formatted = useSyncExternalStore(subscribe, getDate, () => "");

    return  (
        <>
            <div className="absolute top-4 left-4 flex items-center text-xs gap-2">
                <Calendar size={16}/>
                {/* Fixed-width placeholder until mounted, so the date does not shift the layout. */}
                <span className="inline-block h-4 min-w-28 leading-4">{formatted}</span>
            </div>
            <Image src={BannerImg} alt="Banner Image" className='w-full h-60 object-cover rounded-lg' priority/>
            <div className="absolute bottom-4 left-4">
                <p className="text-white mt-auto lg:text-3xl text-xl">
                    <Typewriter
                        words={[
                            'Welcome to my portfolio!', 
                            'Small steps, big impact',
                            'Crafting code with care', 
                            'Breaking things to build better']}
                        loop={false}
                        cursor
                        cursorStyle='_'
                        typeSpeed={80}
                        deleteSpeed={60}
                        delaySpeed={1500}
                    />
                </p>
            </div>
        </>
    )
}

export default Banner;