import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ requireAdmin: vi.fn(), upload: vi.fn(), getPublicUrl: vi.fn() }))

vi.mock("@/lib/auth", () => ({
    requireAdmin: h.requireAdmin,
    createAdminSupabase: vi.fn(async () => ({
        storage: { from: vi.fn(() => ({ upload: h.upload, getPublicUrl: h.getPublicUrl })) },
    })),
}))

import { uploadImage, uploadPdf } from "@/app/admin/(dashboard)/upload/actions"

const PDF = [...Buffer.from("%PDF-1.7\n")]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]

const form = (bytes: ArrayLike<number> | string, folder: string | null = "resumes", name = "cv.pdf", type = "application/pdf") => {
    const fd = new FormData()
    if (folder !== null) fd.set("folder", folder)
    fd.set("file", new File([typeof bytes === "string" ? bytes : new Uint8Array(Array.from(bytes))], name, { type }))
    return fd
}

beforeEach(() => {
    h.requireAdmin.mockReset().mockResolvedValue({ id: "1" })
    h.upload.mockReset().mockResolvedValue({ error: null })
    h.getPublicUrl.mockReset().mockImplementation((p: string) => ({ data: { publicUrl: `https://cdn.example/${p}` } }))
    vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("uploadPdf", () => {
    it("requires admin", async () => {
        h.requireAdmin.mockRejectedValue(new Error("NEXT_REDIRECT"))
        await expect(uploadPdf(form(PDF))).rejects.toThrow("NEXT_REDIRECT")
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("accepts a real PDF, ignoring client name/type", async () => {
        const r = await uploadPdf(form(PDF, "resumes", "../../x.exe", "text/html"))
        expect(r).toHaveProperty("url")
        const [path, , opts] = h.upload.mock.calls[0]
        expect(path).toMatch(/^resumes\/\d{4}\/[0-9a-f-]{36}\.pdf$/)
        expect(opts).toEqual({ contentType: "application/pdf", upsert: false })
    })
    it("rejects non-PDF with .pdf name and application/pdf type", async () => {
        for (const b of ["<html>x</html>", "%PDF", "hello", PNG]) {
            expect(await uploadPdf(form(b))).toEqual({ error: "Unsupported file type. Use a PDF." })
        }
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("only the resumes folder", async () => {
        for (const f of ["projects", "profile", "../resumes", "Resumes", "", null]) {
            expect(await uploadPdf(form(PDF, f))).toEqual({ error: "Invalid upload folder" })
        }
        expect(h.upload).not.toHaveBeenCalled()
    })
    it("size limit 10 MB inclusive", async () => {
        const ok = new Uint8Array(10 * 1024 * 1024)
        ok.set(PDF)
        expect(await uploadPdf(form(ok))).toHaveProperty("url")
        const big = new Uint8Array(10 * 1024 * 1024 + 1)
        big.set(PDF)
        expect(await uploadPdf(form(big))).toEqual({ error: "PDF must be 10 MB or smaller" })
    })
    it("missing/empty file", async () => {
        const fd = new FormData()
        fd.set("folder", "resumes")
        expect(await uploadPdf(fd)).toEqual({ error: "No file provided" })
        expect(await uploadPdf(form([]))).toEqual({ error: "No file provided" })
    })
    it("storage errors are mapped", async () => {
        h.upload.mockResolvedValue({ error: { message: "row-level security", statusCode: "403" } })
        expect(await uploadPdf(form(PDF))).toEqual({ error: "Upload not permitted: check Storage policies" })
        h.upload.mockResolvedValue({ error: { message: "secret bucket" } })
        expect(await uploadPdf(form(PDF))).toEqual({ error: "Upload failed" })
    })
})

describe("uploadImage new folders", () => {
    it.each(["skills", "work", "profile"])("%s accepted", async (folder) => {
        await uploadImage(form(PNG, folder, "a.png", "image/png"))
        expect(h.upload.mock.calls[0][0]).toMatch(new RegExp(`^${folder}/\\d{4}/[0-9a-f-]{36}\\.png$`))
    })
    it("resumes folder not accepted for images; PDF bytes not accepted as image", async () => {
        expect(await uploadImage(form(PNG, "resumes", "a.png", "image/png"))).toEqual({ error: "Invalid upload folder" })
        expect(await uploadImage(form(PDF, "skills", "a.png", "image/png"))).toHaveProperty("error")
    })
    it("SVG still rejected in new folders", async () => {
        for (const f of ["skills", "work", "profile"]) {
            expect(await uploadImage(form('<svg xmlns="http://www.w3.org/2000/svg"/>', f, "a.svg", "image/svg+xml"))).toHaveProperty("error")
        }
        expect(h.upload).not.toHaveBeenCalled()
    })
})
