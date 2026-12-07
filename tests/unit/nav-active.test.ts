import { describe, expect, it, vi } from "vitest"

vi.mock("next/image", () => ({ default: () => null }))
vi.mock("next/link", () => ({ default: () => null }))
vi.mock("next/navigation", () => ({ usePathname: () => "/" }))
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }) }))
vi.mock("@/public/assets/img/grad.png", () => ({ default: {} }))

import { isNavItemActive, type NavItem } from "@/components/reusable/Sidebar"

const item = (href: string, exact?: boolean) => ({ href, label: href, icon: (() => null) as unknown as NavItem["icon"], exact })

describe("isNavItemActive", () => {
    it("matches exact items only on the same path", () => {
        expect(isNavItemActive("/", item("/", true))).toBe(true)
        expect(isNavItemActive("/about", item("/", true))).toBe(false)
        expect(isNavItemActive("/about", item("/about", true))).toBe(true)
        expect(isNavItemActive("/achievement", item("/achievement", true))).toBe(true)
        expect(isNavItemActive("/admin/projects", item("/admin", true))).toBe(false)
    })
    it("matches prefix items on sub-paths", () => {
        expect(isNavItemActive("/project", item("/project"))).toBe(true)
        expect(isNavItemActive("/project/my-slug", item("/project"))).toBe(true)
        expect(isNavItemActive("/about", item("/project"))).toBe(false)
        expect(isNavItemActive("/admin/certifications", item("/admin/certifications"))).toBe(true)
    })
})
