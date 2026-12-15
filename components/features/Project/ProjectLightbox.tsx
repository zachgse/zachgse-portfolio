"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type ProjectLightboxProps = {
    images: { url: string }[]
    name: string
    index: number
    onChange: (index: number) => void
    onClose: () => void
}

const control = "flex items-center justify-center size-10 rounded-md text-white cursor-pointer transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-info";

// Native modal <dialog>: the browser handles the focus trap, Escape and returning focus.
const ProjectLightbox = ({ images, name, index, onChange, onClose }: ProjectLightboxProps) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const many = images.length > 1;

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);

    const go = (delta: number) => onChange((index + delta + images.length) % images.length);

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (!many || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        go(event.key === "ArrowRight" ? 1 : -1);
    };

    return (
        <dialog
            ref={dialogRef}
            // Ignore the close event from the effect cleanup (Strict Mode reopens the dialog right away).
            onClose={(event) => { if (!event.currentTarget.open) onClose(); }}
            onKeyDown={onKeyDown}
            aria-label={`${name} images`}
            className="fixed inset-0 m-0 size-full max-w-none max-h-none bg-neutral-950/95 text-white backdrop:bg-transparent"
        >
            <div className="flex flex-col size-full">
                <div className="flex items-center gap-2 px-4 py-2">
                    <p className="text-sm tabular-nums" aria-live="polite">{name}, {index + 1} of {images.length}</p>
                    <div className="ms-auto flex gap-2">
                        <button type="button" className={control} onClick={onClose} aria-label="Close"><X size={20}/></button>
                    </div>
                </div>
                <div
                    className="relative flex flex-1 min-h-0 items-center justify-center px-16 pb-4"
                    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
                >
                    {many && (
                        <button type="button" className={`${control} absolute left-3 top-1/2 -translate-y-1/2 bg-black/40`} onClick={() => go(-1)} aria-label="Previous image"><ChevronLeft size={24}/></button>
                    )}
                    {/* Same stage size for every image; the image fits inside without cropping. */}
                    <div className="relative w-[min(calc(100vw-8rem),1000px)] h-[min(calc(100dvh-6rem),700px)]">
                        <Image
                            key={images[index].url}
                            src={images[index].url}
                            alt={`${name} image ${index + 1}`}
                            fill
                            sizes="1000px"
                            unoptimized
                            className="object-contain rounded-md"
                        />
                    </div>
                    {many && (
                        <button type="button" className={`${control} absolute right-3 top-1/2 -translate-y-1/2 bg-black/40`} onClick={() => go(1)} aria-label="Next image"><ChevronRight size={24}/></button>
                    )}
                </div>
            </div>
        </dialog>
    );
};

export default ProjectLightbox;
