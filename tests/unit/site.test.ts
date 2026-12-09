import { afterEach, describe, expect, it, vi } from "vitest"

// utils/site.ts reads env at import time, so each case re-imports it with its own env.
const load = async (env: Record<string, string | undefined> = {}) => {
    vi.resetModules()
    for (const key of ["NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_URL"]) {
        vi.stubEnv(key, env[key] ?? "")
    }
    return import("@/utils/site")
}

afterEach(() => {
    vi.unstubAllEnvs()
})

describe("siteUrl", () => {
    it("defaults to the production domain", async () => {
        const { siteUrl } = await load()
        expect(siteUrl).toBe("https://zachgse.vercel.app")
    })

    it("uses NEXT_PUBLIC_SITE_URL as an override", async () => {
        const { siteUrl } = await load({ NEXT_PUBLIC_SITE_URL: "https://example.com" })
        expect(siteUrl).toBe("https://example.com")
    })

    it("strips trailing slashes from the override", async () => {
        expect((await load({ NEXT_PUBLIC_SITE_URL: "https://example.com/" })).siteUrl).toBe("https://example.com")
        expect((await load({ NEXT_PUBLIC_SITE_URL: "https://example.com///" })).siteUrl).toBe("https://example.com")
    })
})

describe("truncate", () => {
    it("returns short text unchanged", async () => {
        const { truncate } = await load()
        expect(truncate("hello world", 160)).toBe("hello world")
    })

    it("collapses whitespace and trims", async () => {
        const { truncate } = await load()
        expect(truncate("  a \n\n b\t c  ")).toBe("a b c")
    })

    it("keeps text of exactly max length", async () => {
        const { truncate } = await load()
        const text = "x".repeat(20)
        expect(truncate(text, 20)).toBe(text)
    })

    it("cuts on a word boundary and adds an ellipsis", async () => {
        const { truncate } = await load()
        const out = truncate("alpha beta gamma delta epsilon", 20)
        expect(out.endsWith("…")).toBe(true)
        expect(out.length).toBeLessThanOrEqual(20)
        expect(out).toBe("alpha beta gamma…")
    })

    it("hard-cuts when there is no usable space", async () => {
        const { truncate } = await load()
        const out = truncate("a".repeat(50), 10)
        expect(out).toBe(`${"a".repeat(9)}…`)
        expect(out.length).toBe(10)
    })

    it("defaults to 160 characters", async () => {
        const { truncate } = await load()
        expect(truncate("word ".repeat(100)).length).toBeLessThanOrEqual(160)
    })
})

describe("canOptimizeImage", () => {
    const supabase = "https://project-ref.supabase.co"

    it("allows root-relative paths", async () => {
        const { canOptimizeImage } = await load({ NEXT_PUBLIC_SUPABASE_URL: supabase })
        expect(canOptimizeImage("/assets/img/grad.png")).toBe(true)
    })

    it("rejects protocol-relative URLs and paths with a query string", async () => {
        const { canOptimizeImage } = await load({ NEXT_PUBLIC_SUPABASE_URL: supabase })
        expect(canOptimizeImage("//evil.com/a.png")).toBe(false)
        expect(canOptimizeImage("/a.png?x=1")).toBe(false)
    })

    it("allows Supabase Storage public assets", async () => {
        const { canOptimizeImage } = await load({ NEXT_PUBLIC_SUPABASE_URL: supabase })
        expect(canOptimizeImage(`${supabase}/storage/v1/object/public/assets/projects/a/01.png`)).toBe(true)
    })

    it("rejects other paths on the Supabase host", async () => {
        const { canOptimizeImage } = await load({ NEXT_PUBLIC_SUPABASE_URL: supabase })
        expect(canOptimizeImage(`${supabase}/storage/v1/object/public/other/a.png`)).toBe(false)
        expect(canOptimizeImage(`${supabase}/storage/v1/object/sign/assets/a.png`)).toBe(false)
    })

    it("rejects Supabase assets with a query string", async () => {
        const { canOptimizeImage } = await load({ NEXT_PUBLIC_SUPABASE_URL: supabase })
        expect(canOptimizeImage(`${supabase}/storage/v1/object/public/assets/a.png?t=1`)).toBe(false)
    })

    it("rejects foreign hosts, lookalike hosts and garbage", async () => {
        const { canOptimizeImage } = await load({ NEXT_PUBLIC_SUPABASE_URL: supabase })
        expect(canOptimizeImage("https://cdn.example.com/storage/v1/object/public/assets/a.png")).toBe(false)
        expect(canOptimizeImage(`${supabase}.evil.com/storage/v1/object/public/assets/a.png`)).toBe(false)
        expect(canOptimizeImage("http://project-ref.supabase.co/storage/v1/object/public/assets/a.png")).toBe(false)
        expect(canOptimizeImage("not a url")).toBe(false)
        expect(canOptimizeImage("")).toBe(false)
    })

    it("falls back to the known project origin when the env var is unset", async () => {
        const { canOptimizeImage } = await load()
        expect(canOptimizeImage("https://uedbfjhktbzvddbsxumd.supabase.co/storage/v1/object/public/assets/a.png")).toBe(true)
    })
})

describe("pageMetadata", () => {
    it("builds title, description, canonical, Open Graph and Twitter metadata", async () => {
        const { pageMetadata } = await load()
        const meta = pageMetadata({ title: "Zach Estrella | About", description: "About me", path: "/about" })
        expect(meta.title).toBe("Zach Estrella | About")
        expect(meta.description).toBe("About me")
        expect(meta.alternates?.canonical).toBe("/about")
        expect(meta.openGraph).toMatchObject({
            type: "website",
            siteName: "Zach Estrella",
            title: "Zach Estrella | About",
            description: "About me",
            url: "/about",
        })
        expect(meta.twitter).toMatchObject({ card: "summary_large_image", title: "Zach Estrella | About", description: "About me" })
    })

    it("includes the default social image in Open Graph and Twitter", async () => {
        const { pageMetadata, defaultOgImage } = await load()
        const meta = pageMetadata({ title: "t", description: "d", path: "/x" })
        expect(defaultOgImage.url).toBe("/opengraph-image")
        expect((meta.openGraph as { images?: unknown[] }).images).toEqual([defaultOgImage])
        expect((meta.twitter as { images?: unknown[] }).images).toEqual(["/opengraph-image"])
    })
})
