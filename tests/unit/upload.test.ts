import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    upload: vi.fn(),
    getPublicUrl: vi.fn(),
}))

vi.mock("@/lib/auth", () => ({
    requireAdmin: h.requireAdmin,
    createAdminSupabase: vi.fn(async () => ({
        storage: { from: vi.fn(() => ({ upload: h.upload, getPublicUrl: h.getPublicUrl })) },
    })),
}))

import { uploadImage } from "@/app/admin/(dashboard)/upload/actions"

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]
const JPG = [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]
const WEBP = [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]

const NO_FOLDER = Symbol("no folder")
const form = (bytes: ArrayLike<number> | string, name = "a.png", folder: unknown = "projects", type = "image/png") => {
    const fd = new FormData()
    if (folder !== NO_FOLDER) fd.set("folder", folder as string)
    const part = typeof bytes === "string" ? bytes : new Uint8Array(Array.from(bytes))
    fd.set("file", new File([part], name, { type }))
    return fd
}

beforeEach(() => {
    h.requireAdmin.mockReset().mockResolvedValue({ id: "1" })
    h.upload.mockReset().mockResolvedValue({ error: null })
    h.getPublicUrl.mockReset().mockImplementation((p: string) => ({ data: { publicUrl: `https://cdn.example/${p}` } }))
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("auth", () => {
    it("calls requireAdmin first; unauthenticated redirect aborts before storage", async () => {
        h.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"))
        await expect(uploadImage(form(PNG))).rejects.toThrow("NEXT_REDIRECT")
        expect(h.upload).not.toHaveBeenCalled()
    })
})

describe("rejections", () => {
    it("non-image", async () => {
        const r = await uploadImage(form("just text", "a.png"))
        expect(r).toHaveProperty("error")
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("HTML renamed to .png with image/png type", async () => {
        const r = await uploadImage(form("<html><script>alert(1)</script></html>", "x.png", "projects", "image/png"))
        expect(r).toHaveProperty("error")
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("SVG renamed to .png", async () => {
        const r = await uploadImage(form('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>', "x.png"))
        expect(r).toHaveProperty("error")
        const r2 = await uploadImage(form('<svg xmlns="http://www.w3.org/2000/svg"/>', "x.svg", "projects", "image/svg+xml"))
        expect(r2).toHaveProperty("error")
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("GIF is rejected (only JPEG/PNG/WebP)", async () => {
        expect(await uploadImage(form("GIF89a......", "a.gif", "projects", "image/gif"))).toHaveProperty("error")
    })
    it("RIFF that is not WEBP", async () => {
        const wav = [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WAVE")]
        expect(await uploadImage(form(wav, "a.webp", "projects", "image/webp"))).toHaveProperty("error")
    })
    it("truncated magic bytes", async () => {
        expect(await uploadImage(form([0x89, 0x50, 0x4e]))).toHaveProperty("error")
    })
    it("> 5 MB", async () => {
        const big = new Uint8Array(5 * 1024 * 1024 + 1)
        big.set(PNG)
        const r = await uploadImage(form(big))
        expect(r).toEqual({ error: "Image must be 5 MB or smaller" })
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("exactly 5 MB is accepted", async () => {
        const big = new Uint8Array(5 * 1024 * 1024)
        big.set(PNG)
        expect(await uploadImage(form(big))).toHaveProperty("url")
    })
    it("unknown / missing / non-string folder", async () => {
        for (const folder of ["admin", "../projects", "projects/../x", "", NO_FOLDER, "PROJECTS"]) {
            expect(await uploadImage(form(PNG, "a.png", folder))).toEqual({ error: "Invalid upload folder" })
        }
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("missing / empty file", async () => {
        const fd = new FormData()
        fd.set("folder", "projects")
        expect(await uploadImage(fd)).toEqual({ error: "No file provided" })
        fd.set("file", "not-a-file")
        expect(await uploadImage(fd)).toEqual({ error: "No file provided" })
        expect(await uploadImage(form([]))).toEqual({ error: "No file provided" })
    })
})

describe("accepts real images", () => {
    const year = new Date().getUTCFullYear()
    it.each([
        ["png", PNG, "image/png"],
        ["jpg", JPG, "image/jpeg"],
        ["webp", WEBP, "image/webp"],
    ])("%s", async (ext, bytes, mime) => {
        // client-provided name and type are ignored
        const r = await uploadImage(form(bytes, "totally-different.exe", "certifications", "text/html"))
        expect(r).toHaveProperty("url")
        const [path, , opts] = h.upload.mock.calls[0]
        expect(path).toMatch(new RegExp(`^certifications/${year}/[0-9a-f-]{36}\\.${ext}$`))
        expect(opts).toEqual({ contentType: mime, upsert: false })
        expect((r as { url: string }).url).toBe(`https://cdn.example/${path}`)
    })
    it("generates a unique path each time", async () => {
        await uploadImage(form(PNG))
        await uploadImage(form(PNG))
        expect(h.upload.mock.calls[0][0]).not.toBe(h.upload.mock.calls[1][0])
    })
    it("path never contains the client filename", async () => {
        await uploadImage(form(PNG, "../../evil.png"))
        expect(h.upload.mock.calls[0][0]).not.toMatch(/evil|\.\./)
    })
})

describe("storage errors", () => {
    it("permission error -> policy hint, no raw message", async () => {
        h.upload.mockResolvedValue({ error: { message: "new row violates row-level security policy", statusCode: "403" } })
        expect(await uploadImage(form(PNG))).toEqual({ error: "Upload not permitted: check Storage policies" })
    })
    it("other error -> generic", async () => {
        h.upload.mockResolvedValue({ error: { message: "bucket internal-name exploded" } })
        const r = await uploadImage(form(PNG))
        expect(r).toEqual({ error: "Upload failed" })
    })
})
