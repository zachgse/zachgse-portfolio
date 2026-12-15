"use client";

import { useState } from "react";
import Image from "next/image";
import { Images } from "lucide-react";
import { canOptimizeImage } from "@/utils/site";
import ProjectLightbox from "./ProjectLightbox";

// Photo-gallery grid: every thumbnail has the same size. Clicking one opens it in ProjectLightbox.
const ProjectGallery = ({ images, name }: { images: { url: string }[]; name: string }) => {
    const [openIndex, setOpenIndex] = useState<number | null>(null);

    if (images.length === 0) return null;

    return (
        <section aria-labelledby="images-heading" className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <Images size={20}/>
                <h2 id="images-heading" className="font-bold text-2xl">Images</h2>
            </div>
            <ul className="flex flex-wrap gap-4">
                {images.map((image, index) => (
                    <li key={`${image.url}-${index}`}>
                        <button
                            type="button"
                            onClick={() => setOpenIndex(index)}
                            aria-label={`Open ${name} image ${index + 1} of ${images.length}`}
                            className="relative block size-[300px] max-w-full overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600 bg-[#f2f1f6] dark:bg-[#313131] cursor-zoom-in transition-colors hover:border-info focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-info"
                        >
                            <Image
                                src={image.url}
                                alt=""
                                fill
                                // Request ~2x the 300px tile so screenshots stay sharp on high-DPI screens.
                                sizes="640px"
                                quality={90}
                                className="object-cover"
                                priority={index === 0}
                                unoptimized={!canOptimizeImage(image.url)}
                            />
                        </button>
                    </li>
                ))}
            </ul>
            {openIndex !== null && (
                <ProjectLightbox
                    images={images}
                    name={name}
                    index={openIndex}
                    onChange={setOpenIndex}
                    onClose={() => setOpenIndex(null)}
                />
            )}
        </section>
    );
};

export default ProjectGallery;
