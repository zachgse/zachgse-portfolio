"use client"
import React from "react";
import { usePathname } from "next/navigation";
import Card from "@/components/reusable/Card";
import Sidebar from "@/components/features/Sidebar";
import Navbar from "@/components/features/Navbar";
import Chatbot from "@/components/features/Chatbot";

// Public site chrome. Owns the mobile menu state: on small screens the Navbar's menu
// button swaps the page content for the Sidebar. On lg+ the sidebar column is always
// visible, so the swap is CSS-only (lg:hidden / lg:contents) and needs no resize listener.
const SiteShell = ({ children }: { children: React.ReactNode }) => {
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
                            <Sidebar/>
                        </Card>
                    </div>
                </div>
                <div className="lg:col-span-6 col-span-8 p-6 lg:mb-0 mb-24">
                    <div className={menuOpen ? "hidden lg:contents" : "contents"}>
                        {children}
                    </div>
                    {menuOpen && (
                        <div className="lg:hidden">
                            <Card>
                                <Sidebar/>
                            </Card>
                        </div>
                    )}
                </div>
            </div>
            <Chatbot/>
            <Navbar
                menuOpen={menuOpen}
                onToggleMenu={() => setOpenOn(menuOpen ? null : pathName)}
                onNavigate={() => setOpenOn(null)}
            />
        </>
    )
}

export default SiteShell;
