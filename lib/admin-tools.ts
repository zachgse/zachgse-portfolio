import "server-only"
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
    getExpertiseById,
    getProfile,
    getProjectById,
    getProjectBySlug,
    listCertifications,
    listExpertise,
    listProjects,
    listSkills,
    setCertificationActive,
    setProjectActive,
    createSkill,
    updateCertification,
    updateExpertise,
    upsertProfile,
    updateProject,
} from "@/db/queries"
import { certificationInsertSchema, expertiseInsertSchema, projectInsertSchema, skillInsertSchema } from "@/db/validation"

/** Expected, user-facing tool failure (bad input combination, not found). Safe to show. */
export class ToolInputError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "ToolInputError"
    }
}

export type AdminToolKind = "read" | "write"
/** Annotation flavour used by the MCP server. */
export type AdminToolAnnotation = "read" | "create" | "update"

export type AdminTool = {
    name: string
    title: string
    description: string
    shape: z.ZodRawShape
    kind: AdminToolKind
    annotation: AdminToolAnnotation
    /** Args must already be validated against `shape` (defaults applied). */
    handler: (args: Record<string, unknown>) => Promise<Record<string, unknown>>
}

type ToolError = { message: string; fieldErrors?: Record<string, string[]> }

/** Maps DAL errors to safe tool errors: no stack traces, no DB messages. */
export const toToolErrorInfo = (err: unknown): ToolError => {
    if (err instanceof ToolInputError) return { message: err.message }
    if (err instanceof ValidationError) {
        const fieldErrors = { ...err.fieldErrors }
        if (err.formErrors.length > 0) fieldErrors._form = err.formErrors
        return { message: "Validation failed", fieldErrors }
    }
    if (err instanceof NotFoundError) return { message: err.message }
    if (err instanceof ConflictError) {
        return { message: err.message, ...(err.field ? { fieldErrors: { [err.field]: [err.message] } } : {}) }
    }
    if (!(err instanceof DatabaseError)) console.error("[mcp] unexpected error:", err)
    return { message: "Internal server error" }
}

function defineTool<S extends z.ZodRawShape>(def: {
    name: string
    title: string
    description: string
    shape: S
    kind: AdminToolKind
    annotation: AdminToolAnnotation
    handler: (args: z.infer<z.ZodObject<S>>) => Promise<Record<string, unknown>>
}): AdminTool {
    return def as unknown as AdminTool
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
const skillFields = skillInsertSchema.shape
const expertiseFields = expertiseInsertSchema.shape

const PROJECT_FORMATS =
    "Formats: slug is lowercase kebab-case (e.g. my-project) and unique; developed_at is YYYY-MM-DD; " +
    "preview_url/github_url and image urls are http(s) URLs; images must already be uploaded (e.g. via /admin)."
const CERT_FORMATS =
    "Formats: achieved_at is YYYY-MM-DD; url is an http(s) URL; icon and image are http(s) URLs or root-relative " +
    "paths (/assets/img/x.png) and must already be uploaded (e.g. via /admin)."

export const adminTools: AdminTool[] = [
    // ---- projects ----
    defineTool({
        name: "list_projects",
        title: "List projects",
        description:
            "List portfolio projects, newest developed_at first, with the total count. Inactive projects are hidden on the public site.",
        shape: listShape,
        kind: "read",
        annotation: "read",
        handler: async ({ includeInactive, limit, offset }) => {
            const [items, total] = await Promise.all([
                listProjects({ includeInactive, limit, offset }),
                countProjects({ includeInactive }),
            ])
            return { items, total }
        },
    }),
    defineTool({
        name: "get_project",
        title: "Get project",
        description: "Get one project (active or inactive) by numeric id or by slug. Provide exactly one of id or slug.",
        shape: { id: id.optional(), slug: z.string().max(100).optional().describe("Kebab-case slug.") },
        kind: "read",
        annotation: "read",
        handler: async ({ id: pid, slug }) => {
            if ((pid === undefined) === (slug === undefined)) throw new ToolInputError("Provide exactly one of id or slug")
            const project = pid !== undefined ? await getProjectById(pid) : await getProjectBySlug(slug!, { includeInactive: true })
            if (!project) throw new ToolInputError("Project not found")
            return { project }
        },
    }),
    defineTool({
        name: "create_project",
        title: "Create project",
        description: `Create a project. ${PROJECT_FORMATS} There is no delete: use set_project_active to hide a project.`,
        shape: projectFields,
        kind: "write",
        annotation: "create",
        handler: async (args) => ({ project: await createProject(args) }),
    }),
    defineTool({
        name: "update_project",
        title: "Update project",
        description: `Update a project by id. Only the fields you pass change (arrays such as tags and images are replaced whole). ${PROJECT_FORMATS}`,
        shape: {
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
        kind: "write",
        annotation: "update",
        handler: async ({ id: pid, ...patch }) => {
            const current = await getProjectById(pid)
            if (!current) throw new ToolInputError("Project not found")
            const input = withCurrent(patch, current as unknown as Record<string, unknown>, ["tags", "images", "is_active"])
            return { project: await updateProject(pid, input) }
        },
    }),
    defineTool({
        name: "set_project_active",
        title: "Show or hide project",
        description: "Set a project active (visible on the public site) or inactive (hidden). This is the way to 'delete' a project; it is reversible.",
        shape: { id, active: z.boolean() },
        kind: "write",
        annotation: "update",
        handler: async ({ id: pid, active }) => ({ project: await setProjectActive(pid, active) }),
    }),

    // ---- certifications ----
    defineTool({
        name: "list_certifications",
        title: "List certifications",
        description: "List certifications, newest achieved_at first, with the total count.",
        shape: listShape,
        kind: "read",
        annotation: "read",
        handler: async ({ includeInactive, limit, offset }) => {
            const [items, total] = await Promise.all([
                listCertifications({ includeInactive, limit, offset }),
                countCertifications({ includeInactive }),
            ])
            return { items, total }
        },
    }),
    defineTool({
        name: "get_certification",
        title: "Get certification",
        description: "Get one certification (active or inactive) by numeric id.",
        shape: { id },
        kind: "read",
        annotation: "read",
        handler: async ({ id: cid }) => {
            const certification = await getCertificationById(cid)
            if (!certification) throw new ToolInputError("Certification not found")
            return { certification }
        },
    }),
    defineTool({
        name: "create_certification",
        title: "Create certification",
        description: `Create a certification. ${CERT_FORMATS} There is no delete: use set_certification_active to hide one.`,
        shape: certFields,
        kind: "write",
        annotation: "create",
        handler: async (args) => ({ certification: await createCertification(args) }),
    }),
    defineTool({
        name: "update_certification",
        title: "Update certification",
        description: `Update a certification by id. Only the fields you pass change. ${CERT_FORMATS}`,
        shape: {
            id,
            title: certFields.title.optional(),
            issuer: certFields.issuer.optional(),
            url: certFields.url.optional(),
            icon: certFields.icon.optional(),
            image: certFields.image.optional(),
            is_active: z.boolean().optional(),
            achieved_at: certFields.achieved_at.optional(),
        },
        kind: "write",
        annotation: "update",
        handler: async ({ id: cid, ...patch }) => {
            const current = await getCertificationById(cid)
            if (!current) throw new ToolInputError("Certification not found")
            const input = withCurrent(patch, current as unknown as Record<string, unknown>, ["is_active"])
            return { certification: await updateCertification(cid, input) }
        },
    }),
    defineTool({
        name: "set_certification_active",
        title: "Show or hide certification",
        description: "Set a certification active (visible) or inactive (hidden). This is the way to 'delete' a certification; it is reversible.",
        shape: { id, active: z.boolean() },
        kind: "write",
        annotation: "update",
        handler: async ({ id: cid, active }) => ({ certification: await setCertificationActive(cid, active) }),
    }),

    // ---- skills ----
    defineTool({
        name: "list_skills",
        title: "List skills",
        description: "List Home-page skills (technologies marquee) ordered by row, sort_order, with the total count.",
        shape: { includeInactive: listShape.includeInactive },
        kind: "read",
        annotation: "read",
        handler: async ({ includeInactive }) => {
            const items = await listSkills({ includeInactive })
            return { items, total: items.length }
        },
    }),
    defineTool({
        name: "create_skill",
        title: "Create skill",
        description:
            "Add a skill. row is 1 or 2 (which Home marquee it appears in). icon is an http(s) URL or root-relative path " +
            "(/assets/img/x.png) and must already be uploaded (e.g. via /admin).",
        shape: skillFields,
        kind: "write",
        annotation: "create",
        handler: async (args) => ({ skill: await createSkill(args) }),
    }),

    // ---- expertise ----
    defineTool({
        name: "list_expertise",
        title: "List expertise",
        description: "List expertise entries (Home page) ordered by sort_order, with the total count.",
        shape: { includeInactive: listShape.includeInactive },
        kind: "read",
        annotation: "read",
        handler: async ({ includeInactive }) => {
            const items = await listExpertise({ includeInactive })
            return { items, total: items.length }
        },
    }),
    defineTool({
        name: "update_expertise",
        title: "Update expertise",
        description: "Update an expertise entry by id (see list_expertise). Only the fields you pass change.",
        shape: {
            id,
            title: expertiseFields.title.optional(),
            description: expertiseFields.description.optional(),
            sort_order: z.number().int().min(0).optional(),
            is_active: z.boolean().optional(),
        },
        kind: "write",
        annotation: "update",
        handler: async ({ id: eid, ...patch }) => {
            const current = await getExpertiseById(eid)
            if (!current) throw new ToolInputError("Expertise not found")
            const input = withCurrent(patch, current as unknown as Record<string, unknown>, ["sort_order", "is_active"])
            return { expertise: await updateExpertise(eid, input) }
        },
    }),

    // ---- about / profile ----
    defineTool({
        name: "get_profile",
        title: "Get profile",
        description: "Get the About-page profile (name, photo, email, bio). Returns null if never saved.",
        shape: {},
        kind: "read",
        annotation: "read",
        handler: async () => ({ profile: await getProfile() }),
    }),
    defineTool({
        name: "update_profile_bio",
        title: "Update About bio",
        description: "Replace the About-page bio text (max 10000 chars). Name, photo and email stay unchanged. The profile must already exist.",
        shape: { bio: z.string().trim().min(1).max(10000) },
        kind: "write",
        annotation: "update",
        handler: async ({ bio }) => {
            const current = await getProfile()
            if (!current) throw new ToolInputError("Profile not found: create it in /admin/about first")
            const { name, photo, email } = current
            return { profile: await upsertProfile({ name, photo, email, bio }) }
        },
    }),
]

export const getAdminTool = (name: string): AdminTool | undefined => adminTools.find((t) => t.name === name)
