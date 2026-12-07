"use client"
import clsx from "clsx";
import { Award, Folder, House, Menu, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavbarProps = {
    menuOpen: boolean
    onToggleMenu: () => void
    onNavigate: () => void
}

const Navbar = ({ menuOpen, onToggleMenu, onNavigate }: NavbarProps) => {
    const pathName = usePathname();
    // While the menu is open it is the active tab, as the old /toggled page was.
    const isActive = (active: boolean) => !menuOpen && active;

    return (
        <div className="w-full h-20 lg:hidden block bg-white dark:bg-[#212121] text-black dark:text-white fixed bottom-0 grid grid-cols-5 justify-items-center z-50 px-6">
            <Link href="/" onClick={onNavigate} className={clsx("w-full flex items-center justify-center hover:border-t-4 hover:border-info hover:bg-gray-100 dark:hover:bg-[#2c2c2c]",
                                isActive(pathName == "/") && "border-t-4 border-info"
            )}>
                <House size={28}/>
            </Link>
            <Link href="/about" onClick={onNavigate} className={clsx("w-full flex items-center justify-center hover:border-t-4 hover:border-info hover:bg-gray-100 dark:hover:bg-[#2c2c2c]",
                                isActive(pathName == "/about") && "border-t-4 border-info"
            )}>
                <UserRound size={28}/>
            </Link>
            <Link href="/project" onClick={onNavigate} className={clsx("w-full flex items-center justify-center hover:border-t-4 hover:border-info hover:bg-gray-100 dark:hover:bg-[#2c2c2c]",
                                isActive(pathName.startsWith("/project")) && "border-t-4 border-info"
            )}>
                <Folder size={28}/>
            </Link>
            <Link href="/achievement" onClick={onNavigate} className={clsx("w-full flex items-center justify-center hover:border-t-4 hover:border-info hover:bg-gray-100 dark:hover:bg-[#2c2c2c]",
                                isActive(pathName == "/achievement") && "border-t-4 border-info"
            )}>
                <Award size={28}/>
            </Link>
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
