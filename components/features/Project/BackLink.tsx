"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

const cameFromThisSite = () => {
    if (window.history.length <= 1) return false;
    if (!document.referrer) return true;
    try {
        return new URL(document.referrer).origin === window.location.origin;
    } catch {
        return false;
    }
}

const BackLink = ({ fallbackHref, label }: { fallbackHref: string; label: string }) => {
    const router = useRouter();

    const onClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        if (!cameFromThisSite()) return;
        event.preventDefault();
        router.back();
    }

    return (
        <Link href={fallbackHref} onClick={onClick} aria-label={label}>
            <ArrowLeft size={20}/>
        </Link>
    )
}

export default BackLink;
