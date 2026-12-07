"use server"

import { randomUUID } from "node:crypto"
import { createAdminSupabase, requireAdmin } from "@/lib/auth"
import type { UploadResult } from "@/components/admin/types"

const MAX_BYTES = 5 * 1024 * 1024
const FOLDERS = ["projects", "certifications"] as const
const BUCKET = "assets"

type Detected = { ext: "jpg" | "png" | "webp"; mime: string }

// The real type comes from the file's magic bytes; the client-provided name and type are ignored.
// SVG is rejected on purpose: it can carry scripts.
const detectType = (b: Uint8Array): Detected | null => {
    if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" }
    if (
        b.length >= 8 &&
        [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)
    ) {
        return { ext: "png", mime: "image/png" }
    }
    if (
        b.length >= 12 &&
        String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
        String.fromCharCode(...b.slice(8, 12)) === "WEBP"
    ) {
        return { ext: "webp", mime: "image/webp" }
    }
    return null
}

export const uploadImage = async (formData: FormData): Promise<UploadResult> => {
    await requireAdmin()

    const folder = formData.get("folder")
    const file = formData.get("file")
    if (typeof folder !== "string" || !(FOLDERS as readonly string[]).includes(folder)) {
        return { error: "Invalid upload folder" }
    }
    if (!(file instanceof File) || file.size === 0) return { error: "No file provided" }
    if (file.size > MAX_BYTES) return { error: "Image must be 5 MB or smaller" }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (bytes.length > MAX_BYTES) return { error: "Image must be 5 MB or smaller" }
    const type = detectType(bytes)
    if (!type) return { error: "Unsupported file type. Use JPEG, PNG or WebP (SVG is not allowed)." }

    const path = `${folder}/${new Date().getUTCFullYear()}/${randomUUID()}.${type.ext}`
    const supabase = await createAdminSupabase()
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
        contentType: type.mime,
        upsert: false,
    })
    if (error) {
        const status = (error as { statusCode?: string | number }).statusCode
        const denied =
            String(status) === "403" || String(status) === "401" || /row-level security|not authorized|unauthorized|permission/i.test(error.message)
        console.error("[upload] storage error:", error.message)
        return { error: denied ? "Upload not permitted: check Storage policies" : "Upload failed" }
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
    return { url: data.publicUrl }
}
