import { getAdmin } from "@/lib/auth"
import { AssistantRequestError, runAssistant } from "@/lib/assistant"
import { json } from "@/app/api/admin/_lib/handler"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const MAX_BODY_BYTES = 1024 * 1024

/** Cookie-authenticated mutations must come from the same origin (CSRF defence). */
const sameOrigin = (request: Request): boolean => {
    const origin = request.headers.get("origin")
    if (!origin) return false
    const host = request.headers.get("host") ?? new URL(request.url).host
    try {
        return new URL(origin).host === host
    } catch {
        return false
    }
}

/** POST: one assistant turn. Admin session only (no Bearer token). */
export const POST = async (request: Request): Promise<Response> => {
    try {
        if (!(await getAdmin())) return json({ error: "Unauthorized" }, 401)
        if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403)

        const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()
        if (type !== "application/json") return json({ error: "Content-Type must be application/json" }, 415)
        const declared = request.headers.get("content-length")
        if (declared !== null && Number(declared) > MAX_BODY_BYTES) return json({ error: "Request body too large" }, 413)

        const raw = await request.text()
        if (raw.length > MAX_BODY_BYTES) return json({ error: "Request body too large" }, 413)

        let body: unknown
        try {
            body = JSON.parse(raw)
        } catch {
            return json({ error: "Malformed JSON body" }, 400)
        }

        try {
            return json(await runAssistant(body as Parameters<typeof runAssistant>[0]))
        } catch (err) {
            if (err instanceof AssistantRequestError) return json({ error: err.message }, 400)
            throw err
        }
    } catch (err) {
        console.error("[api/admin/assistant] error:", err)
        return json({ error: "The assistant is unavailable. Please try again." }, 500)
    }
}
