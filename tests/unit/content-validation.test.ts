import { describe, expect, it } from "vitest"
import {
    expertiseInsertSchema,
    expertiseUpdateSchema,
    profileInsertSchema,
    profileUpdateSchema,
    resumeInsertSchema,
    resumeUpdateSchema,
    skillInsertSchema,
    skillUpdateSchema,
    workExperienceInsertSchema,
    workExperienceUpdateSchema,
} from "@/db/validation"

const ok = (r: { success: boolean }) => r.success

describe("resume", () => {
    const base = { label: "CV 2026", file_url: "https://x.test/a.pdf" }
    it("accepts http(s), root-relative, spaces and %20", () => {
        for (const u of ["https://x.test/a.pdf", "http://x.test/a.pdf", "/assets/pdf/Zach Estrella - Resume.pdf", "/assets/pdf/Zach%20Estrella.pdf"]) {
            expect(ok(resumeInsertSchema.safeParse({ ...base, file_url: u }))).toBe(true)
        }
    })
    it("rejects //evil, ftp:, javascript:, data:, bare names, newlines", () => {
        for (const u of ["//evil.com/a.pdf", "ftp://x.test/a.pdf", "javascript:alert(1)", "data:text/html,x", "a.pdf", "/a\nb.pdf", ""]) {
            expect(ok(resumeInsertSchema.safeParse({ ...base, file_url: u }))).toBe(false)
        }
    })
    it("is_active defaults to false on insert", () => {
        expect(resumeInsertSchema.parse(base).is_active).toBe(false)
    })
    it("update strips is_active and allows empty patch (query layer rejects it)", () => {
        expect(resumeUpdateSchema.parse({ label: "x", is_active: true })).toEqual({ label: "x" })
        expect(resumeUpdateSchema.parse({})).toEqual({})
    })
})

describe("skill", () => {
    const base = { name: "React", icon: "/assets/img/react.png", row: 1 }
    it("accepts row 1 and 2, defaults", () => {
        expect(skillInsertSchema.parse(base)).toMatchObject({ sort_order: 0, is_active: true })
        expect(ok(skillInsertSchema.safeParse({ ...base, row: 2 }))).toBe(true)
    })
    it("rejects rows 0 and 3, non-int, '1'", () => {
        for (const row of [0, 3, 1.5, "1", null]) expect(ok(skillInsertSchema.safeParse({ ...base, row }))).toBe(false)
    })
    it("sort_order limits", () => {
        expect(ok(skillInsertSchema.safeParse({ ...base, sort_order: 1000000 }))).toBe(true)
        expect(ok(skillInsertSchema.safeParse({ ...base, sort_order: -1000000 }))).toBe(true)
        for (const s of [1000001, -1000001, 1.2, NaN]) expect(ok(skillInsertSchema.safeParse({ ...base, sort_order: s }))).toBe(false)
    })
    it("icon rejects javascript:, //evil, ftp:", () => {
        for (const icon of ["javascript:alert(1)", "//evil/x.png", "ftp://x/y.png", "x.png"]) {
            expect(ok(skillInsertSchema.safeParse({ ...base, icon }))).toBe(false)
        }
    })
    it("update is partial without defaults", () => {
        expect(skillUpdateSchema.parse({})).toEqual({})
        expect(skillUpdateSchema.parse({ row: 2 })).toEqual({ row: 2 })
        expect(ok(skillUpdateSchema.safeParse({ row: 3 }))).toBe(false)
    })
})

describe("expertise", () => {
    it("requires title and description, defaults", () => {
        expect(expertiseInsertSchema.parse({ title: "t", description: "d" })).toMatchObject({ sort_order: 0, is_active: true })
        expect(ok(expertiseInsertSchema.safeParse({ title: "  ", description: "d" }))).toBe(false)
        expect(ok(expertiseInsertSchema.safeParse({ title: "t", description: "d".repeat(10001) }))).toBe(false)
    })
    it("empty update", () => expect(expertiseUpdateSchema.parse({})).toEqual({}))
})

describe("profile", () => {
    const base = { name: "Zach", photo: "/assets/img/me.png", email: "z@example.com", bio: "bio" }
    it("accepts a full profile and trims email", () => {
        expect(profileInsertSchema.parse({ ...base, email: "  z@example.com " }).email).toBe("z@example.com")
    })
    it("rejects bad email", () => {
        for (const email of ["nope", "a@", "@b.com", "a b@c.com", ""]) expect(ok(profileInsertSchema.safeParse({ ...base, email }))).toBe(false)
    })
    it("requires the full shape on insert; partial allowed on update", () => {
        expect(ok(profileInsertSchema.safeParse({ name: "x" }))).toBe(false)
        expect(ok(profileUpdateSchema.safeParse({ name: "x" }))).toBe(true)
    })
})

describe("work experience", () => {
    const base = { role: "Dev", company: "Acme", logo: "/assets/img/a.png", started_at: "2022-08-01" }
    it("ended_at nullish (Present)", () => {
        for (const ended_at of [undefined, null]) expect(ok(workExperienceInsertSchema.safeParse({ ...base, ended_at }))).toBe(true)
    })
    it("rejects ended_at before started_at, accepts equal", () => {
        const bad = workExperienceInsertSchema.safeParse({ ...base, ended_at: "2022-07-31" })
        expect(bad.success).toBe(false)
        if (!bad.success) expect(bad.error.issues[0].path).toEqual(["ended_at"])
        expect(ok(workExperienceInsertSchema.safeParse({ ...base, ended_at: "2022-08-01" }))).toBe(true)
    })
    it("rejects impossible dates and bad formats", () => {
        for (const started_at of ["2022-02-30", "2022-8-1", "garbage"]) expect(ok(workExperienceInsertSchema.safeParse({ ...base, started_at }))).toBe(false)
    })
    it("update: both dates checked, single date passes (query layer checks stored row), empty ok", () => {
        expect(ok(workExperienceUpdateSchema.safeParse({ started_at: "2023-01-01", ended_at: "2022-01-01" }))).toBe(false)
        expect(ok(workExperienceUpdateSchema.safeParse({ ended_at: "2022-01-01" }))).toBe(true)
        expect(workExperienceUpdateSchema.parse({})).toEqual({})
    })
})
