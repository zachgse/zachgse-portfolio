import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { authorizeApiRequest } from "@/lib/auth"
import { createMcpServer } from "@/lib/mcp/server"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const MAX_BODY_BYTES = 1024 * 1024
const HEADERS = { "Cache-Control": "no-store" }

const json = (body: unknown, status: number, extra: Record<string, string> = {}) =>
    Response.json(body, { status, headers: { ...HEADERS, ...extra } })

const rpcError = (status: number, message: string, extra: Record<string, string> = {}) =>
    json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, status, extra)

const originAllowed = (request: Request): boolean => {
    const origin = request.headers.get("origin")
    if (!origin) return true
    const host = request.headers.get("host") ?? new URL(request.url).host
    try {
        return new URL(origin).host === host
    } catch {
        return false
    }
}

export async function POST(request: Request): Promise<Response> {
    try {
        // Token only: a session cookie must never drive MCP calls.
        const auth = await authorizeApiRequest(request)
        if (!auth.ok || auth.via !== "token") {
            return json({ error: "Unauthorized" }, 401, { "WWW-Authenticate": "Bearer" })
        }
        if (!originAllowed(request)) return json({ error: "Forbidden" }, 403)

        const declared = request.headers.get("content-length")
        if (declared !== null && Number(declared) > MAX_BODY_BYTES) return rpcError(413, "Request body too large")

        // Read with a hard cap (content-length may be absent or wrong).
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
                    return rpcError(413, "Request body too large")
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
        let parsedBody: unknown
        try {
            parsedBody = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buf))
        } catch {
            return rpcError(400, "Parse error")
        }

        const transport = new WebStandardStreamableHTTPServerTransport({
            sessionIdGenerator: undefined, // stateless
            enableJsonResponse: true,
        })
        const server = createMcpServer()
        await server.connect(transport)

        const response = await transport.handleRequest(request, { parsedBody })
        const headers = new Headers(response.headers)
        headers.set("Cache-Control", "no-store")
        return new Response(response.body, { status: response.status, headers })
    } catch (err) {
        console.error("[api/mcp] unexpected error:", err)
        return rpcError(500, "Internal server error")
    }
}

const methodNotAllowed = () => json({ error: "Method not allowed" }, 405, { Allow: "POST" })
export const GET = methodNotAllowed
export const DELETE = methodNotAllowed
