"use client"
import React from "react";
import { usePathname } from "next/navigation";
import Card from "@/components/reusable/Card";
import Sidebar, { type NavItem, type SidebarProps } from "@/components/reusable/Sidebar";
import Navbar from "@/components/reusable/Navbar";

type AppShellProps = SidebarProps & {
    links: NavItem[]
    // Floating widget (bottom-right), e.g. the chatbot or admin assistant.
    floating?: React.ReactNode
    children: React.ReactNode
}

// Shared app chrome. Owns the mobile menu state: on small screens the Navbar's menu
// button swaps the page content for the Sidebar. On lg+ the sidebar column is always
// visible, so the swap is CSS-only (lg:hidden / lg:contents) and needs no resize listener.
const AppShell = ({ links, subtitle, action, footer, floating, children }: AppShellProps) => {
    const pathName = usePathname();
    // The menu is tied to the path it was opened on, so any navigation closes it.
    const [openOn, setOpenOn] = React.useState<string | null>(null);
    const menuOpen = openOn === pathName;

    return (
        <>
            <div className="grid grid-cols-8 w-full min-h-screen">
                <div className="lg:col-span-2 lg:block hidden sticky top-0 h-screen p-6">
                    <div className="h-full">
                        <Card className="h-full">
                            <Sidebar links={links} subtitle={subtitle} action={action} footer={footer}/>
                        </Card>
                    </div>
                </div>
                <div className="lg:col-span-6 col-span-8 min-w-0 p-6 lg:mb-0 mb-24">
                    <div className={menuOpen ? "hidden lg:contents" : "contents"}>
                        {children}
                    </div>
                    {menuOpen && (
                        <div className="lg:hidden">
                            <Card>
                                <Sidebar links={links} subtitle={subtitle} action={action} footer={footer}/>
                            </Card>
                        </div>
                    )}
                </div>
            </div>
            {floating}
            <Navbar
                links={links}
                menuOpen={menuOpen}
                onToggleMenu={() => setOpenOn(menuOpen ? null : pathName)}
                onNavigate={() => setOpenOn(null)}
            />
        </>
    )
}

export default AppShell;
