export type ActionResult = {
    fieldErrors?: Record<string, string[]>
    formError?: string
} | void

export type UploadResult = { url: string } | { error: string }
