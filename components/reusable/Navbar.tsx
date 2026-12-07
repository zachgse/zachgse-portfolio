"use client"
import clsx from "clsx";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isNavItemActive, type NavItem } from "@/components/reusable/Sidebar";

type NavbarProps = {
    links: NavItem[]
    menuOpen: boolean
    onToggleMenu: () => void
    onNavigate: () => void
}

const Navbar = ({ links, menuOpen, onToggleMenu, onNavigate }: NavbarProps) => {
    const pathName = usePathname();
    // While the menu is open it is the active tab, as the old /toggled page was.
    const isActive = (active: boolean) => !menuOpen && active;

    return (
        <div
            className="w-full h-20 lg:hidden bg-white dark:bg-[#212121] text-black dark:text-white fixed bottom-0 grid justify-items-center z-50 px-6"
            style={{ gridTemplateColumns: `repeat(${links.length + 1}, minmax(0, 1fr))` }}
        >
            {links.map((link) => {
                const Icon = link.icon;
                return (
                    <Link key={link.href} href={link.href} onClick={onNavigate} aria-label={link.label} className={clsx("w-full flex items-center justify-center hover:border-t-4 hover:border-info hover:bg-gray-100 dark:hover:bg-[#2c2c2c]",
                                        isActive(isNavItemActive(pathName, link)) && "border-t-4 border-info"
                    )}>
                        <Icon size={28}/>
                    </Link>
                )
            })}
            <button type="button" onClick={onToggleMenu} aria-label="Menu" aria-expanded={menuOpen}
                className={clsx("w-full flex items-center justify-center cursor-pointer hover:border-t-4 hover:border-info hover:bg-gray-100 dark:hover:bg-[#2c2c2c]",
                                menuOpen && "border-t-4 border-info"
            )}>
                <Menu size={28}/>
            </button>
        </div>
    )
}

export default Navbar;
