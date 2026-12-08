"use client"
import clsx from "clsx";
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
            <div className="grid grid-cols-8 w-full min-h-dvh">
                <div className="lg:col-span-2 lg:block hidden sticky top-0 h-dvh p-6">
                    <div className="h-full">
                        <Card className="h-full">
                            <Sidebar links={links} subtitle={subtitle} action={action} footer={footer}/>
                        </Card>
                    </div>
                </div>
                {/* Bottom padding keeps the end of the page clear of the floating chat button
                    (h-12 at bottom-8 on lg, bottom-24 above the h-20 mobile Navbar).
                    With the mobile menu open, the column fills the viewport above the h-20
                    Navbar exactly (p-6 leaves the gap), so the page does not scroll. */}
                <div className={clsx("lg:col-span-6 col-span-8 min-w-0 p-6 lg:pb-24",
                                menuOpen ? "h-[calc(100dvh-5rem)] lg:h-auto" : "pb-16 mb-24 lg:mb-0")}>
                    <div className={menuOpen ? "hidden lg:contents" : "contents"}>
                        {children}
                    </div>
                    {menuOpen && (
                        <div className="lg:hidden h-full">
                            <Card className="h-full">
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
