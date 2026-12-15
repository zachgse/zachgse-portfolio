"use client"
import React, { useEffect, useState } from "react";
import { Award, Download, Folder, House, LayoutDashboard, UserRound } from "lucide-react";
import AppShell from "@/components/reusable/AppShell";
import Button from "@/components/reusable/Button";
import type { NavItem } from "@/components/reusable/Sidebar";
import Chatbot from "@/components/features/Chatbot";

const links: NavItem[] = [
    { href: "/", label: "Home", icon: House, exact: true },
    { href: "/about", label: "About", icon: UserRound, exact: true },
    { href: "/project", label: "Projects", icon: Folder },
    { href: "/achievement", label: "Achievements", icon: Award, exact: true },
];

// Public site chrome: the shared AppShell with the site's links, resume button and chatbot.
const adminLink: NavItem = { href: "/admin", label: "Admin", icon: LayoutDashboard, reload: true };

const SiteShell = ({ children, resumeUrl }: { children: React.ReactNode, resumeUrl: string }) => {
    const [isAdmin, setIsAdmin] = useState(false);

    // The public pages are static, so ask the server after mount whether the admin is signed in.
    useEffect(() => {
        let cancelled = false;
        fetch("/api/admin/session", { cache: "no-store" })
            .then((res) => (res.ok ? res.json() : null))
            .then((data: { admin?: boolean } | null) => { if (!cancelled) setIsAdmin(data?.admin === true); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, []);

    return (
    <AppShell
        links={isAdmin ? [...links, adminLink] : links}
        subtitle="Software Engineer"
        action={
            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                <Button type="primary">
                    <Download size={20}/>
                    Resume
                </Button>
            </a>
        }
        footer={
            <p className="text-xs text-gray-500 dark:text-white" suppressHydrationWarning>
                Built by Zach Estrella © {new Date().getFullYear()} All rights reserved
            </p>
        }
        floating={<Chatbot/>}
    >
        {children}
    </AppShell>
    );
}

export default SiteShell;
