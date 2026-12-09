"use client"
import React from "react";
import { Award, Download, Folder, House, UserRound } from "lucide-react";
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
const SiteShell = ({ children, resumeUrl }: { children: React.ReactNode, resumeUrl: string }) => (
    <AppShell
        links={links}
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
)

export default SiteShell;
