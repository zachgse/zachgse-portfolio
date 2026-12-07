import "server-only"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js"
import { adminTools, toToolErrorInfo, type AdminToolAnnotation } from "@/lib/admin-tools"

const ANNOTATIONS: Record<AdminToolAnnotation, ToolAnnotations> = {
    read: { readOnlyHint: true, openWorldHint: false },
    create: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    update: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}

const ok = (data: Record<string, unknown>): CallToolResult => ({
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
})

const fail = (message: string, fieldErrors?: Record<string, string[]>): CallToolResult => ({
    content: [{ type: "text", text: JSON.stringify({ error: message, ...(fieldErrors ? { fieldErrors } : {}) }, null, 2) }],
    isError: true,
})

/** Fresh server per request (stateless transport). */
export const createMcpServer = (): McpServer => {
    const server = new McpServer({ name: "zachgse-portfolio", version: "1.0.0" })

    for (const tool of adminTools) {
        server.registerTool(
            tool.name,
            {
                title: tool.title,
                description: tool.description,
                inputSchema: tool.shape,
                annotations: ANNOTATIONS[tool.annotation],
            },
            async (args: Record<string, unknown>): Promise<CallToolResult> => {
                try {
                    return ok(await tool.handler(args))
                } catch (err) {
                    const { message, fieldErrors } = toToolErrorInfo(err)
                    return fail(message, fieldErrors)
                }
            },
        )
    }

    return server
}
