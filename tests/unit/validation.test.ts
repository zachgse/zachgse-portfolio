import { describe, expect, it } from "vitest"
import {
    certificationInsertSchema,
    certificationUpdateSchema,
    projectInsertSchema,
    projectUpdateSchema,
} from "@/db/validation"
import { validCert, validProject } from "../helpers"

const okProject = (o: Record<string, unknown>) => projectInsertSchema.safeParse({ ...validProject, ...o })
const okCert = (o: Record<string, unknown>) => certificationInsertSchema.safeParse({ ...validCert, ...o })

describe("slug", () => {
    it.each(["a", "my-project", "a1-b2-c3"])("accepts %s", (slug) => {
        expect(okProject({ slug }).success).toBe(true)
    })
    it.each(["My-Project", "my_project", "-a", "a-", "a--b", "a b", "", "   ", "a/b", "../x", "a".repeat(101)])(
        "rejects %j",
        (slug) => {
            expect(okProject({ slug }).success).toBe(false)
        },
    )
})

describe("http(s) URLs", () => {
    it.each(["https://example.com", "http://example.com/x?y=1"])("accepts %s", (u) => {
        expect(okProject({ preview_url: u }).success).toBe(true)
    })
    it.each(["javascript:alert(1)", "ftp://example.com", "//evil.com", "data:text/html,x", "example.com", "file:///etc/passwd", "JaVaScRiPt:alert(1)"])(
        "rejects %s",
        (u) => {
            expect(okProject({ preview_url: u }).success).toBe(false)
            expect(okProject({ github_url: u }).success).toBe(false)
            expect(okCert({ url: u }).success).toBe(false)
            expect(okProject({ images: [{ url: u }] }).success).toBe(false)
        },
    )
    it("allows null/undefined optional urls", () => {
        expect(okProject({ preview_url: null, github_url: null }).success).toBe(true)
        expect(okProject({}).success).toBe(true)
    })
    it("rejects overly long URLs", () => {
        expect(okProject({ preview_url: "https://a.com/" + "x".repeat(2100) }).success).toBe(false)
    })
})

describe("icon / image refs", () => {
    it.each(["https://x.com/a.png", "/assets/img/a.png"])("accepts %s", (v) => {
        expect(okCert({ icon: v, image: v }).success).toBe(true)
    })
    it.each(["//evil.com/a.png", "javascript:alert(1)", "assets/a.png", "/a b.png", "", "ftp://x/a.png"])("rejects %j", (v) => {
        expect(okCert({ icon: v }).success).toBe(false)
        expect(okCert({ image: v }).success).toBe(false)
    })
})

describe("dates", () => {
    it.each(["2025-01-31", "2024-02-29", "2025-12-01"])("accepts %s", (d) => {
        expect(okProject({ developed_at: d }).success).toBe(true)
        expect(okCert({ achieved_at: d }).success).toBe(true)
    })
    it.each(["2025-02-30", "2025-1-5", "2025-13-01", "2023-02-29", "2025-00-10", "25-01-01", "2025/01/01", "2025-01-31T00:00:00Z", ""])(
        "rejects %j",
        (d) => {
            expect(okProject({ developed_at: d }).success).toBe(false)
            expect(okCert({ achieved_at: d }).success).toBe(false)
        },
    )
})

describe("text trimming and limits", () => {
    it("trims", () => {
        const r = okProject({ name: "  Hello  " })
        expect(r.success && r.data.name).toBe("Hello")
    })
    it("rejects empty / whitespace-only", () => {
        expect(okProject({ name: "" }).success).toBe(false)
        expect(okProject({ name: "   " }).success).toBe(false)
        expect(okProject({ description: " " }).success).toBe(false)
        expect(okCert({ title: "" }).success).toBe(false)
    })
    it("enforces max lengths", () => {
        expect(okProject({ name: "a".repeat(121) }).success).toBe(false)
        expect(okProject({ name: "a".repeat(120) }).success).toBe(true)
        expect(okProject({ description: "a".repeat(10001) }).success).toBe(false)
        expect(okCert({ title: "a".repeat(201) }).success).toBe(false)
    })
    it("tags <= 30, images <= 20", () => {
        const tag = (n: number) => Array.from({ length: n }, (_, i) => ({ tag: `t${i}` }))
        const img = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://x.com/${i}.png` }))
        expect(okProject({ tags: tag(30) }).success).toBe(true)
        expect(okProject({ tags: tag(31) }).success).toBe(false)
        expect(okProject({ images: img(20) }).success).toBe(true)
        expect(okProject({ images: img(21) }).success).toBe(false)
        expect(okProject({ tags: [{ tag: "" }] }).success).toBe(false)
    })
})

describe("insert defaults", () => {
    it("applies defaults for tags, images, is_active", () => {
        const r = projectInsertSchema.parse(validProject)
        expect(r.tags).toEqual([])
        expect(r.images).toEqual([])
        expect(r.is_active).toBe(true)
        expect(certificationInsertSchema.parse(validCert).is_active).toBe(true)
    })
    it("respects explicit is_active=false", () => {
        expect(projectInsertSchema.parse({ ...validProject, is_active: false }).is_active).toBe(false)
    })
    it("requires core fields", () => {
        expect(projectInsertSchema.safeParse({}).success).toBe(false)
        expect(certificationInsertSchema.safeParse({}).success).toBe(false)
    })
})

describe("update schemas", () => {
    it("applies NO defaults", () => {
        expect(projectUpdateSchema.parse({ name: "x" })).toEqual({ name: "x" })
        expect(certificationUpdateSchema.parse({ title: "x" })).toEqual({ title: "x" })
        expect(projectUpdateSchema.parse({})).toEqual({})
        expect(certificationUpdateSchema.parse({})).toEqual({})
    })
    it("strips unknown keys such as id and created_at", () => {
        expect(projectUpdateSchema.parse({ name: "x", id: 5, created_at: "now", evil: 1 })).toEqual({ name: "x" })
        expect(certificationUpdateSchema.parse({ title: "x", id: 5, created_at: "now" })).toEqual({ title: "x" })
        const ins = projectInsertSchema.parse({ ...validProject, id: 9, created_at: "now" })
        expect(ins).not.toHaveProperty("id")
        expect(ins).not.toHaveProperty("created_at")
    })
    it("still validates provided fields", () => {
        expect(projectUpdateSchema.safeParse({ slug: "Bad Slug" }).success).toBe(false)
        expect(projectUpdateSchema.safeParse({ developed_at: "2025-02-30" }).success).toBe(false)
        expect(projectUpdateSchema.safeParse({ preview_url: "javascript:1" }).success).toBe(false)
        expect(certificationUpdateSchema.safeParse({ icon: "//evil" }).success).toBe(false)
    })
    it("allows clearing nullable urls", () => {
        expect(projectUpdateSchema.parse({ preview_url: null })).toEqual({ preview_url: null })
    })
})
