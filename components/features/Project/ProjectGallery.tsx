"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { canOptimizeImage } from "@/utils/site";
import ProjectLightbox from "./ProjectLightbox";

const VISIBLE_THUMBS = 4;

const arrow = "absolute top-1/2 -translate-y-1/2 z-10 flex items-center justify-center h-10 w-6 bg-black/50 text-white cursor-pointer hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-info";

// Product-style gallery (Shopee-like). Desktop: one large image with a 4-thumbnail slider below it.
// Mobile: swipeable one-image-per-slide slider. Clicking the large image opens ProjectLightbox.
const ProjectGallery = ({ images, name }: { images: { url: string }[]; name: string }) => {
    const [active, setActive] = useState(0);
    const [start, setStart] = useState(0); // first visible thumbnail
    const [openIndex, setOpenIndex] = useState<number | null>(null);
    const scroller = useRef<HTMLUListElement>(null);

    if (images.length === 0) return null;

    const maxStart = Math.max(images.length - VISIBLE_THUMBS, 0);
    const select = (index: number) => {
        setActive(index);
        // keep the selected thumbnail inside the 4-wide window
        setStart((s) => Math.min(Math.max(s, index - VISIBLE_THUMBS + 1), index, maxStart));
    };
    const shift = (delta: number) => setStart((s) => Math.min(Math.max(s + delta, 0), maxStart));

    const onScroll = () => {
        const el = scroller.current;
        if (!el) return;
        const index = Math.round(el.scrollLeft / el.clientWidth);
        if (index !== active) setActive(index);
    };

    const goTo = (index: number) => {
        const el = scroller.current;
        if (!el) return;
        el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
        setActive(index);
    };

    const imageProps = (url: string, index: number) => ({
        src: url,
        fill: true as const,
        sizes: "(min-width: 768px) 480px, 100vw",
        quality: 90,
        className: "object-cover",
        priority: index === 0,
        unoptimized: !canOptimizeImage(url),
    });

    const frame = "relative block w-full aspect-square overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600 bg-[#f2f1f6] dark:bg-[#313131]";

    return (
        <section aria-label={`${name} images`} className="flex flex-col gap-3 min-w-0">
            {/* Mobile: slider */}
            <div className="md:hidden relative">
                <ul ref={scroller} onScroll={onScroll}
                    className="flex overflow-x-auto snap-x snap-mandatory rounded-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {images.map((image, index) => (
                        <li key={`${image.url}-${index}`} className="w-full shrink-0 snap-center">
                            <button type="button" onClick={() => setOpenIndex(index)}
                                aria-label={`Open ${name} image ${index + 1} of ${images.length}`}
                                className={`${frame} cursor-zoom-in`}>
                                <Image alt="" {...imageProps(image.url, index)}/>
                            </button>
                        </li>
                    ))}
                </ul>
                {images.length > 1 && (["prev", "next"] as const).map((dir) => {
                    const delta = dir === "prev" ? -1 : 1;
                    const target = active + delta;
                    if (target < 0 || target >= images.length) return null;
                    return (
                        <button key={dir} type="button" onClick={() => goTo(target)}
                            aria-label={dir === "prev" ? "Previous image" : "Next image"}
                            className={`absolute top-1/2 -translate-y-1/2 ${dir === "prev" ? "left-2" : "right-2"} flex items-center justify-center size-10 rounded-full bg-black/50 text-white cursor-pointer active:bg-black/70 focus-visible:outline-2 focus-visible:outline-info`}>
                            {dir === "prev" ? <ChevronLeft size={22}/> : <ChevronRight size={22}/>}
                        </button>
                    );
                })}
                {images.length > 1 && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/40 px-2 py-1">
                        {images.map((_, index) => (
                            <button key={index} type="button" onClick={() => goTo(index)}
                                aria-label={`Go to image ${index + 1}`}
                                aria-current={index === active}
                                className={`h-2 rounded-full transition-all cursor-pointer ${index === active ? "w-5 bg-white" : "w-2 bg-white/50"}`}/>
                        ))}
                    </div>
                )}
                {images.length > 1 && (
                    <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white tabular-nums pointer-events-none">
                        {active + 1}/{images.length}
                    </span>
                )}
            </div>

            {/* Desktop: large image + thumbnail slider */}
            <button type="button" onClick={() => setOpenIndex(active)}
                aria-label={`Open ${name} image ${active + 1} of ${images.length}`}
                className={`${frame} hidden md:block cursor-zoom-in transition-colors hover:border-info focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-info`}>
                <Image alt="" key={images[active].url} {...imageProps(images[active].url, active)}/>
            </button>

            {images.length > 1 && (
                <div className="hidden md:block relative">
                    <ul className="grid grid-cols-4 gap-2">
                        {images.slice(start, start + VISIBLE_THUMBS).map((image, i) => {
                            const index = start + i;
                            return (
                                <li key={`${image.url}-${index}`}>
                                    <button type="button" onClick={() => select(index)}
                                        onMouseEnter={() => setActive(index)}
                                        aria-label={`Show image ${index + 1}`}
                                        aria-current={index === active}
                                        className={`relative block w-full aspect-square overflow-hidden border-2 bg-[#f2f1f6] dark:bg-[#313131] cursor-pointer transition-colors ${index === active ? "border-info" : "border-transparent hover:border-info/60"}`}>
                                        <Image src={image.url} alt="" fill sizes="(min-width: 1024px) 240px, 25vw" quality={90} className="object-cover"
                                            unoptimized={!canOptimizeImage(image.url)}/>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                    {start > 0 && (
                        <button type="button" className={`${arrow} left-0`} onClick={() => shift(-1)} aria-label="Previous thumbnails"><ChevronLeft size={18}/></button>
                    )}
                    {start < maxStart && (
                        <button type="button" className={`${arrow} right-0`} onClick={() => shift(1)} aria-label="Next thumbnails"><ChevronRight size={18}/></button>
                    )}
                </div>
            )}

            {openIndex !== null && (
                <ProjectLightbox
                    images={images}
                    name={name}
                    index={openIndex}
                    onChange={(i) => { setOpenIndex(i); select(i); }}
                    onClose={() => setOpenIndex(null)}
                />
            )}
        </section>
    );
};

export default ProjectGallery;
