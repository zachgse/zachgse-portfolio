export type ActionResult =
    | { ok: true }
    | { ok?: false; fieldErrors?: Record<string, string[]>; formError?: string }

export type UploadResult = { url: string } | { error: string }
