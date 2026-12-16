import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/db/queries/documents", () => ({}))
vi.mock("@google/genai", () => ({}))

import { buildDocuments } from "@/lib/documents"
import type { DocumentSources } from "@/db/queries/documents"
import type { ProfileType } from "@/utils/types"

const meta = { is_active: true, created_at: "x", updated_at: "x" }
const empty: DocumentSources = { projects: [], certifications: [], skills: [], expertise: [], work: [], profile: null }
const sources = {
    projects: [{
        ...meta, id: 7, name: "Alpha", slug: "alpha", description: "Does things",
        tags: [{ tag: "Next" }, { tag: "" }], images: [], preview_url: "https://a.test", github_url: null, developed_at: "2025-01-01",
    }],
    certifications: [{ ...meta, id: 3, title: "Cert A", issuer: "Org", url: "https://c.test", icon: "", image: "", achieved_at: "2024-12-31" }],
    skills: [{ ...meta, id: 1, name: "React", icon: "", row: 1, sort_order: 0 }, { ...meta, id: 2, name: "SQL", icon: "", row: 2, sort_order: 0 }],
    expertise: [{ ...meta, id: 4, title: "AI", description: "LLM work", sort_order: 0 }],
    work: [],
    profile: { id: 1, name: "Z", photo: "/p.png", email: "me@example.com", bio: "Hello bio" },
} as unknown as DocumentSources

const work = (ended_at: string | null) => ({
    ...empty,
    work: [{
        ...meta, id: 9, role: "Engineer", company: "Acme", logo: "/secret-logo.png", started_at: "2022-03-01", ended_at,
        notes: "salary 999",
    }],
} as unknown as DocumentSources)

afterEach(() => {
    vi.unstubAllEnvs()
})

describe("buildDocuments", () => {
    it("is deterministic", () => {
        expect(buildDocuments(sources)).toEqual(buildDocuments(structuredClone(sources)))
    })

    it("builds one doc per source plus overviews, with the expected types and keys", () => {
        expect(buildDocuments(sources).map((d) => [d.source_type, d.source_id, d.type])).toEqual([
            ["project", "7", "project"],
            ["project_overview", "all", "project"],
            ["certification", "3", "license"],
            ["certification_overview", "all", "license"],
            ["expertise", "4", "experience"],
            ["skills", "all", "experience"],
            ["profile", "bio", "general"],
            ["contact", "all", "general"],
            ["education", "all", "general"],
        ])
    })

    it("renders project fields, dropping empty tags and null URLs", () => {
        expect(buildDocuments(sources)[0].text).toBe(
            "Project by Zach Estrella: Alpha\nDeveloped: January 2025\nDescription: Does things\nTags: Next\nLive URL: https://a.test",
        )
    })

    it("has a sha256 hash that changes with the text", () => {
        const before = buildDocuments(sources)
        const after = buildDocuments({ ...sources, profile: { ...sources.profile, bio: "Other bio" } as ProfileType })
        const hash = (docs: typeof before, t: string) => docs.find((d) => d.source_type === t)!.content_hash
        expect(hash(before, "profile")).toMatch(/^[0-9a-f]{64}$/)
        expect(hash(after, "profile")).not.toBe(hash(before, "profile"))
        expect(hash(after, "project")).toBe(hash(before, "project"))
    })

    it("has hashes that change with the embedding model while text stays equal", () => {
        vi.stubEnv("GOOGLE_EMBEDDING_MODEL", "model-a")
        const a = buildDocuments(sources)
        vi.stubEnv("GOOGLE_EMBEDDING_MODEL", "model-b")
        const b = buildDocuments(sources)
        expect(b.map((d) => d.text)).toEqual(a.map((d) => d.text))
        a.forEach((d, i) => expect(b[i].content_hash).not.toBe(d.content_hash))
    })

    it("emits nothing for a row that is absent from the sources (deactivated)", () => {
        const docs = buildDocuments({ ...sources, projects: [] })
        expect(docs.some((d) => d.source_type.startsWith("project"))).toBe(false)
        expect(JSON.stringify(docs)).not.toContain("Alpha")
    })

    it("empty sources give only contact + education", () => {
        expect(buildDocuments(empty).map((d) => d.source_type)).toEqual(["contact", "education"])
    })

    it("null profile: no profile doc and no email line, links still present", () => {
        const docs = buildDocuments({ ...sources, profile: null })
        expect(docs.some((d) => d.source_type === "profile")).toBe(false)
        const contact = docs.find((d) => d.source_type === "contact")!
        expect(contact.text).not.toContain("Email:")
        expect(contact.text).toContain("LinkedIn: https://www.linkedin.com/in/zach-estrella/")
    })

    it("work docs contain only role, company and dates", () => {
        expect(buildDocuments(work("2024-11-30"))[0]).toMatchObject({
            source_type: "work", source_id: "9", type: "experience",
            text: "Work experience of Zach Estrella\nRole: Engineer\nCompany: Acme\nStart: March 2022\nEnd: November 2024",
        })
    })

    it("an ongoing job ends in Present", () => {
        expect(buildDocuments(work(null))[0].text).toBe(
            "Work experience of Zach Estrella\nRole: Engineer\nCompany: Acme\nStart: March 2022\nEnd: Present",
        )
    })

    it("leaves an unparseable date as is", () => {
        expect(buildDocuments(work("2024-13-01"))[0].text).toContain("End: 2024-13-01")
    })
})
