import "server-only"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js"
import { z } from "zod"
import {
    ConflictError,
    DatabaseError,
    NotFoundError,
    ValidationError,
    countCertifications,
    countProjects,
    createCertification,
    createProject,
    getCertificationById,
    getProjectById,
    getProjectBySlug,
    listCertifications,
    listProjects,
    setCertificationActive,
    setProjectActive,
    updateCertification,
    updateProject,
} from "@/db/queries"
import { certificationInsertSchema, projectInsertSchema } from "@/db/validation"

const READ: ToolAnnotations = { readOnlyHint: true, openWorldHint: false }
const CREATE: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
const UPDATE: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }

const ok = (data: Record<string, unknown>): CallToolResult => ({
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
})

const fail = (message: string, fieldErrors?: Record<string, string[]>): CallToolResult => ({
    content: [{ type: "text", text: JSON.stringify({ error: message, ...(fieldErrors ? { fieldErrors } : {}) }, null, 2) }],
    isError: true,
})

/** Maps DAL errors to safe tool errors: no stack traces, no DB messages. */
const toToolError = (err: unknown): CallToolResult => {
    if (err instanceof ValidationError) {
        const fieldErrors = { ...err.fieldErrors }
        if (err.formErrors.length > 0) fieldErrors._form = err.formErrors
        return fail("Validation failed", fieldErrors)
    }
    if (err instanceof NotFoundError) return fail(err.message)
    if (err instanceof ConflictError) {
        return fail(err.message, err.field ? { [err.field]: [err.message] } : undefined)
    }
    if (!(err instanceof DatabaseError)) console.error("[mcp] unexpected error:", err)
    return fail("Internal server error")
}

const safe =
    <A>(fn: (args: A) => Promise<CallToolResult>) =>
    async (args: A): Promise<CallToolResult> => {
        try {
            return await fn(args)
        } catch (err) {
            return toToolError(err)
        }
    }

const id = z.number().int().positive().describe("Numeric row id (see list_* tools).")
const listShape = {
    includeInactive: z.boolean().default(true).describe("Include inactive (hidden) rows. Defaults to true."),
    limit: z.number().int().min(1).max(100).optional().describe("Max rows to return (1-100). Omit for all."),
    offset: z.number().int().min(0).optional().describe("Rows to skip (>= 0)."),
}

/*
 * Update patches: the DAL's partial schemas re-apply insert defaults (tags, images,
 * is_active) to omitted fields, which would silently reset them. Fill those from the
 * current row so omitted fields really stay unchanged.
 */
const withCurrent = (patch: Record<string, unknown>, current: Record<string, unknown>, keys: string[]) => {
    const out = { ...patch }
    for (const k of keys) if (out[k] === undefined) out[k] = current[k]
    return out
}

const projectFields = projectInsertSchema.shape
const certFields = certificationInsertSchema.shape

const PROJECT_FORMATS =
    "Formats: slug is lowercase kebab-case (e.g. my-project) and unique; developed_at is YYYY-MM-DD; " +
    "preview_url/github_url and image urls are http(s) URLs; images must already be uploaded (e.g. via /admin)."
const CERT_FORMATS =
    "Formats: achieved_at is YYYY-MM-DD; url is an http(s) URL; icon and image are http(s) URLs or root-relative " +
    "paths (/assets/img/x.png) and must already be uploaded (e.g. via /admin)."

/** Fresh server per request (stateless transport). */
export const createMcpServer = (): McpServer => {
    const server = new McpServer({ name: "zachgse-portfolio", version: "1.0.0" })

    // ---- projects ----
    server.registerTool(
        "list_projects",
        {
            title: "List projects",
            description:
                "List portfolio projects, newest developed_at first, with the total count. Inactive projects are hidden on the public site.",
            inputSchema: listShape,
            annotations: READ,
        },
        safe(async ({ includeInactive, limit, offset }) => {
            const [items, total] = await Promise.all([
                listProjects({ includeInactive, limit, offset }),
                countProjects({ includeInactive }),
            ])
            return ok({ items, total })
        }),
    )

    server.registerTool(
        "get_project",
        {
            title: "Get project",
            description: "Get one project (active or inactive) by numeric id or by slug. Provide exactly one of id or slug.",
            inputSchema: { id: id.optional(), slug: z.string().max(100).optional().describe("Kebab-case slug.") },
            annotations: READ,
        },
        safe(async ({ id: pid, slug }) => {
            if ((pid === undefined) === (slug === undefined)) return fail("Provide exactly one of id or slug")
            const project = pid !== undefined ? await getProjectById(pid) : await getProjectBySlug(slug!, { includeInactive: true })
            return project ? ok({ project }) : fail("Project not found")
        }),
    )

    server.registerTool(
        "create_project",
        {
            title: "Create project",
            description: `Create a project. ${PROJECT_FORMATS} There is no delete: use set_project_active to hide a project.`,
            inputSchema: projectFields,
            annotations: CREATE,
        },
        safe(async (args) => ok({ project: await createProject(args) })),
    )

    server.registerTool(
        "update_project",
        {
            title: "Update project",
            description: `Update a project by id. Only the fields you pass change (arrays such as tags and images are replaced whole). ${PROJECT_FORMATS}`,
            inputSchema: {
                id,
                name: projectFields.name.optional(),
                slug: projectFields.slug.optional(),
                tags: z.array(z.object({ tag: z.string() })).max(30).optional().describe("Replaces all tags: [{tag}]."),
                description: projectFields.description.optional(),
                images: z.array(z.object({ url: z.string() })).max(20).optional().describe("Replaces all images: [{url}]."),
                preview_url: projectFields.preview_url,
                github_url: projectFields.github_url,
                is_active: z.boolean().optional(),
                developed_at: projectFields.developed_at.optional(),
            },
            annotations: UPDATE,
        },
        safe(async ({ id: pid, ...patch }) => {
            const current = await getProjectById(pid)
            if (!current) return fail("Project not found")
            const input = withCurrent(patch, current as unknown as Record<string, unknown>, ["tags", "images", "is_active"])
            return ok({ project: await updateProject(pid, input) })
        }),
    )

    server.registerTool(
        "set_project_active",
        {
            title: "Show or hide project",
            description: "Set a project active (visible on the public site) or inactive (hidden). This is the way to 'delete' a project; it is reversible.",
            inputSchema: { id, active: z.boolean() },
            annotations: UPDATE,
        },
        safe(async ({ id: pid, active }) => ok({ project: await setProjectActive(pid, active) })),
    )

    // ---- certifications ----
    server.registerTool(
        "list_certifications",
        {
            title: "List certifications",
            description: "List certifications, newest achieved_at first, with the total count.",
            inputSchema: listShape,
            annotations: READ,
        },
        safe(async ({ includeInactive, limit, offset }) => {
            const [items, total] = await Promise.all([
                listCertifications({ includeInactive, limit, offset }),
                countCertifications({ includeInactive }),
            ])
            return ok({ items, total })
        }),
    )

    server.registerTool(
        "get_certification",
        {
            title: "Get certification",
            description: "Get one certification (active or inactive) by numeric id.",
            inputSchema: { id },
            annotations: READ,
        },
        safe(async ({ id: cid }) => {
            const certification = await getCertificationById(cid)
            return certification ? ok({ certification }) : fail("Certification not found")
        }),
    )

    server.registerTool(
        "create_certification",
        {
            title: "Create certification",
            description: `Create a certification. ${CERT_FORMATS} There is no delete: use set_certification_active to hide one.`,
            inputSchema: certFields,
            annotations: CREATE,
        },
        safe(async (args) => ok({ certification: await createCertification(args) })),
    )

    server.registerTool(
        "update_certification",
        {
            title: "Update certification",
            description: `Update a certification by id. Only the fields you pass change. ${CERT_FORMATS}`,
            inputSchema: {
                id,
                title: certFields.title.optional(),
                issuer: certFields.issuer.optional(),
                url: certFields.url.optional(),
                icon: certFields.icon.optional(),
                image: certFields.image.optional(),
                is_active: z.boolean().optional(),
                achieved_at: certFields.achieved_at.optional(),
            },
            annotations: UPDATE,
        },
        safe(async ({ id: cid, ...patch }) => {
            const current = await getCertificationById(cid)
            if (!current) return fail("Certification not found")
            const input = withCurrent(patch, current as unknown as Record<string, unknown>, ["is_active"])
            return ok({ certification: await updateCertification(cid, input) })
        }),
    )

    server.registerTool(
        "set_certification_active",
        {
            title: "Show or hide certification",
            description: "Set a certification active (visible) or inactive (hidden). This is the way to 'delete' a certification; it is reversible.",
            inputSchema: { id, active: z.boolean() },
            annotations: UPDATE,
        },
        safe(async ({ id: cid, active }) => ok({ certification: await setCertificationActive(cid, active) })),
    )

    return server
}
