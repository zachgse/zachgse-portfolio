"use client"
import clsx from "clsx";
import Image from "next/image";
import Link from "next/link";
import GradPic from "@/public/assets/img/grad.png"
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Moon, type LucideIcon } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

export type NavItem = {
    href: string
    label: string
    icon: LucideIcon
    exact?: boolean
    // Full page load instead of client navigation (used to cross between the site and admin, which mount different theme providers).
    reload?: boolean
}

export const isNavItemActive = (pathName: string, link: NavItem) =>
    link.exact ? pathName === link.href : pathName.startsWith(link.href);

export type SidebarProps = {
    subtitle: string
    // Rendered under the name (e.g. a download button).
    action?: ReactNode
    // Rendered at the very bottom (e.g. copyright line).
    footer?: ReactNode
}

type NavAnchorProps = Omit<React.ComponentProps<"a">, "href"> & { link: NavItem };

export const NavAnchor = ({ link, ...props }: NavAnchorProps) =>
    link.reload ? <a href={link.href} {...props} /> : <Link href={link.href} {...props} />;

const subscribe = () => () => {};

const Sidebar = ({ links, subtitle, action, footer }: SidebarProps & { links: NavItem[] }) => {
    const pathName = usePathname();
    const { resolvedTheme, setTheme } = useTheme();
    // resolvedTheme is undefined on the server, so only trust it after mount.
    const mounted = useSyncExternalStore(subscribe, () => true, () => false);
    const dark = mounted && resolvedTheme === "dark";

    return (
        <div className="h-full flex flex-col gap-4">
            <div className="w-32 h-32 relative overflow-hidden rounded-full mx-auto">
                <Image
                    src={GradPic}
                    alt="Zach Estrella"
                    fill
                    className="object-cover object-top scale-100"
                    priority
                />
            </div>
            <div className="text-center">
                <p className="font-bold text-center text-2xl">Zach Estrella</p>
                <p className="text-center">{subtitle}</p>
            </div>
            {action}
            <div className="flex flex-col lg:block hidden">
                {links.map((link) => {
                    const Icon = link.icon;
                    return (
                        <NavAnchor key={link.href} link={link} className={clsx("w-full flex items-center gap-3 cursor-pointer hover:bg-gray-100 dark:hover:bg-[#2c2c2c] p-3",
                                                    isNavItemActive(pathName, link) && "text-info bg-gray-100 dark:bg-[#2c2c2c] dark:hover:bg-[#2c2c2c]"
                        )}>
                            <Icon size={20}/>
                            {link.label}
                        </NavAnchor>
                    )
                })}
            </div>
            <div className="mt-auto flex flex-col items-center gap-8">
                <div className="w-full bg-gray-100 dark:bg-[#2c2c2c] rounded-md flex items-center gap-2 h-16 p-4">
                    <Moon size={20}/>
                    Dark Mode
                    <input onChange={() => setTheme(dark ? "light" : "dark")} checked={dark}
                        type="checkbox"
                        className="toggle theme-controller ml-auto"/>
                </div>
                {footer}
            </div>
        </div>
    )
}

export default Sidebar;
