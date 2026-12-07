import "server-only"
import { authorizeApiRequest } from "@/lib/auth"
import { ConflictError, DatabaseError, NotFoundError, ValidationError } from "@/db/queries"

export const MAX_BODY_BYTES = 100 * 1024

const BASE_HEADERS = { "Cache-Control": "no-store" }

export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
    Response.json(body, { status, headers: { ...BASE_HEADERS, ...extra } })

export class HttpError extends Error {
    constructor(
        readonly status: number,
        message: string,
        readonly fieldErrors?: Record<string, string[]>,
    ) {
        super(message)
        this.name = "HttpError"
    }
}

const errorResponse = (err: unknown): Response => {
    if (err instanceof HttpError) {
        return json({ error: err.message, ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}) }, err.status)
    }
    if (err instanceof ValidationError) {
        const fieldErrors = { ...err.fieldErrors }
        if (err.formErrors.length > 0) fieldErrors._form = err.formErrors
        return json({ error: "Validation failed", fieldErrors }, 400)
    }
    if (err instanceof NotFoundError) return json({ error: err.message }, 404)
    if (err instanceof ConflictError) {
        return json({ error: err.message, ...(err.field ? { fieldErrors: { [err.field]: [err.message] } } : {}) }, 409)
    }
    if (!(err instanceof DatabaseError)) console.error("[api/admin] unexpected error:", err)
    return json({ error: "Internal server error" }, 500)
}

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

export type AdminContext<P> = { request: Request; params: P; via: "token" | "session" }

/**
 * Wraps a route handler: auth (401), CSRF for session mutations (403),
 * error mapping and JSON responses. The handler returns a Response or a
 * plain value (sent as `{ data }`), or `{ status, data }` via `created()`.
 */
export const withAdmin =
    <P = Record<string, never>>(handler: (ctx: AdminContext<P>) => Promise<Response>) =>
    async (request: Request, routeCtx?: { params: Promise<P> }): Promise<Response> => {
        try {
            const auth = await authorizeApiRequest(request)
            if (!auth.ok) {
                return json({ error: "Unauthorized" }, 401, { "WWW-Authenticate": "Bearer" })
            }
            if (auth.via === "session" && request.method !== "GET" && request.method !== "HEAD") {
                if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403)
            }
            const params = (routeCtx?.params ? await routeCtx.params : {}) as P
            return await handler({ request, params, via: auth.via })
        } catch (err) {
            return errorResponse(err)
        }
    }

/** Reads and parses a JSON body: 415 / 413 / 400 on bad input. */
export const readJsonBody = async (request: Request): Promise<unknown> => {
    const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()
    if (type !== "application/json") throw new HttpError(415, "Content-Type must be application/json")

    const declared = request.headers.get("content-length")
    if (declared !== null && Number(declared) > MAX_BODY_BYTES) throw new HttpError(413, "Request body too large")

    const chunks: Uint8Array[] = []
    let size = 0
    if (request.body) {
        const reader = request.body.getReader()
        for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            size += value.byteLength
            if (size > MAX_BODY_BYTES) {
                await reader.cancel().catch(() => {})
                throw new HttpError(413, "Request body too large")
            }
            chunks.push(value)
        }
    }
    const buf = new Uint8Array(size)
    let off = 0
    for (const c of chunks) {
        buf.set(c, off)
        off += c.byteLength
    }
    try {
        return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buf))
    } catch {
        throw new HttpError(400, "Malformed JSON body")
    }
}

/** `[id]` segment: positive safe integer or 400. */
export const parseId = (raw: string): number => {
    if (!/^[1-9]\d{0,15}$/.test(raw)) throw new HttpError(400, "Invalid id")
    const id = Number(raw)
    if (!Number.isSafeInteger(id)) throw new HttpError(400, "Invalid id")
    return id
}

/** Raw list query params; invalid values become NaN/strings so the DAL's Zod rejects them (400). */
export const parseListParams = (request: Request) => {
    const sp = new URL(request.url).searchParams
    const num = (k: string) => {
        const v = sp.get(k)
        if (v === null) return undefined
        return /^\d+$/.test(v) ? Number(v) : Number.NaN
    }
    const inc = sp.get("includeInactive")
    const includeInactive = inc === null ? true : inc === "true" ? true : inc === "false" ? false : (inc as unknown as boolean)
    return { includeInactive, limit: num("limit"), offset: num("offset") }
}

/** True if the body is exactly `{ is_active: boolean }`. */
export const isActiveOnly = (body: unknown): body is { is_active: boolean } =>
    typeof body === "object" &&
    body !== null &&
    !Array.isArray(body) &&
    Object.keys(body).length === 1 &&
    typeof (body as Record<string, unknown>).is_active === "boolean"
