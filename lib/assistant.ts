import "server-only"
import { GoogleGenAI, type Content, type FunctionDeclaration, type GenerateContentResponse, type Part } from "@google/genai"
import { z } from "zod"
import { adminTools, getAdminTool, toToolErrorInfo, type AdminTool } from "@/lib/admin-tools"

export const MAX_HISTORY = 60
export const MAX_MESSAGE_CHARS = 4000
export const MAX_ITERATIONS = 6

/** Thrown for malformed requests (route maps to 400). */
export class AssistantRequestError extends Error {
    constructor(message: string) {
        super(message)
        this.name = "AssistantRequestError"
    }
}

// ---- request validation ----

const callSchema = z.looseObject({
    name: z.string().min(1).max(100),
    args: z.record(z.string(), z.unknown()).optional(),
    id: z.string().max(200).optional(),
})
const responseSchema = z.looseObject({
    name: z.string().min(1).max(100),
    response: z.record(z.string(), z.unknown()).optional(),
    id: z.string().max(200).optional(),
})
const partSchema = z.looseObject({
    text: z.string().max(50_000).optional(),
    functionCall: callSchema.optional(),
    functionResponse: responseSchema.optional(),
})
const contentSchema = z.object({
    role: z.enum(["user", "model"]),
    parts: z.array(partSchema).min(1).max(30),
})

export const assistantRequestSchema = z
    .object({
        history: z.array(contentSchema).max(MAX_HISTORY).default([]),
        message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS).optional(),
        decision: z.enum(["approve", "reject"]).optional(),
    })
    .refine((v) => (v.message === undefined) !== (v.decision === undefined), {
        message: "Provide exactly one of message or decision",
    })

export type AssistantRequest = z.input<typeof assistantRequestSchema>

// ---- response types ----

export type PendingAction = { name: string; title: string; args: Record<string, unknown> }
export type ActionResult = { name: string; title: string; status: "done" | "failed" | "declined"; error?: string }

export type AssistantResult =
    | { status: "reply"; history: Content[]; text: string; mutated: boolean; actions: ActionResult[] }
    | { status: "confirm"; history: Content[]; pending: PendingAction; mutated: boolean; actions: ActionResult[] }

export type GeminiLike = {
    models: {
        generateContent: (params: {
            model: string
            contents: Content[]
            config?: Record<string, unknown>
        }) => Promise<Pick<GenerateContentResponse, "candidates">>
    }
}

export type AssistantDeps = {
    client?: GeminiLike
    model?: string
    now?: () => Date
}

// ---- tools -> Gemini declarations ----

const toDeclaration = (tool: AdminTool): FunctionDeclaration => {
    const schema = z.toJSONSchema(z.object(tool.shape), { io: "input", unrepresentable: "any" }) as Record<string, unknown>
    delete schema.$schema
    return { name: tool.name, description: tool.description, parametersJsonSchema: schema }
}

let declarations: FunctionDeclaration[] | undefined
export const getFunctionDeclarations = (): FunctionDeclaration[] => (declarations ??= adminTools.map(toDeclaration))

export const buildSystemInstruction = (today: string): string =>
    [
        "You are the portfolio admin assistant for Zach. You help the admin manage the portfolio's projects and certifications.",
        "You can only act through the provided tools; you cannot do anything else (no browsing, no file uploads, no code).",
        "Always look records up (list or get) before updating or hiding them, so you use the correct ids. Never guess or invent ids, slugs, or URLs.",
        "There is no delete. To remove something from the public site, hide it with set_project_active / set_certification_active (active: false); this is reversible.",
        "Images must already be uploaded; never invent image URLs. If an image is needed and the admin did not give one, ask for it.",
        "Write actions (create, update, show/hide) are shown to the admin for confirmation before they run. Propose one write at a time.",
        "If a tool returns an error, explain it briefly and fix the input if you can.",
        "Keep replies short and plain. Do not repeat large JSON back; summarise.",
        `Today's date is ${today} (YYYY-MM-DD). Use it to resolve relative dates like "last month".`,
    ].join("\n")

// ---- helpers ----

const callsOf = (content: Content | undefined) =>
    (content?.parts ?? []).flatMap((p) => (p.functionCall?.name ? [{ name: p.functionCall.name, args: (p.functionCall.args ?? {}) as Record<string, unknown>, id: p.functionCall.id }] : []))

const textOf = (content: Content | undefined): string =>
    (content?.parts ?? [])
        .filter((p) => typeof p.text === "string" && !p.thought)
        .map((p) => p.text)
        .join("")
        .trim()

type Call = ReturnType<typeof callsOf>[number]

/** Validates args with the tool's zod shape, runs the handler, maps errors safely. */
const execute = async (
    tool: AdminTool | undefined,
    call: Call,
): Promise<{ ok: boolean; response: Record<string, unknown>; error?: string }> => {
    if (!tool) return { ok: false, response: { error: "Unknown tool" }, error: "Unknown tool" }
    const parsed = z.object(tool.shape).safeParse(call.args)
    if (!parsed.success) {
        const fieldErrors = z.flattenError(parsed.error).fieldErrors as Record<string, string[]>
        return { ok: false, response: { error: "Invalid arguments", fieldErrors }, error: "Invalid arguments" }
    }
    try {
        return { ok: true, response: await tool.handler(parsed.data) }
    } catch (err) {
        const { message, fieldErrors } = toToolErrorInfo(err)
        return { ok: false, response: { error: message, ...(fieldErrors ? { fieldErrors } : {}) }, error: message }
    }
}

const fnResponsePart = (call: Call, response: Record<string, unknown>): Part => ({
    functionResponse: { name: call.name, ...(call.id ? { id: call.id } : {}), response },
})

const getClient = (deps: AssistantDeps): GeminiLike => {
    if (deps.client) return deps.client
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY
    if (!apiKey) throw new Error("GOOGLE_GEMINI_API_KEY is not set")
    return new GoogleGenAI({ apiKey }) as unknown as GeminiLike
}

// ---- main entry ----

/**
 * One assistant turn. Stateless: the caller passes the full Gemini history.
 * Read tools run automatically; the first write tool call stops the loop and
 * is returned as `confirm`. Resume with `decision` after the admin decides.
 */
export const runAssistant = async (input: AssistantRequest, deps: AssistantDeps = {}): Promise<AssistantResult> => {
    const req = assistantRequestSchema.safeParse(input)
    if (!req.success) throw new AssistantRequestError("Invalid request")
    const { message, decision } = req.data
    const history: Content[] = [...(req.data.history as Content[])]
    const actions: ActionResult[] = []
    let mutated = false

    const last = history[history.length - 1]
    const lastCalls = last?.role === "model" ? callsOf(last) : []

    /** Answers every function call of a model turn; `decide` handles the pending write. */
    const answerCalls = async (modelContent: Content, decide: "approve" | "reject" | "none"): Promise<{ pending?: Call }> => {
        const calls = callsOf(modelContent)
        const firstWrite = calls.find((c) => getAdminTool(c.name)?.kind === "write")
        if (firstWrite && decide === "none") return { pending: firstWrite }

        const parts: Part[] = []
        for (const call of calls) {
            const tool = getAdminTool(call.name)
            if (tool?.kind === "write") {
                if (call !== firstWrite) {
                    parts.push(fnResponsePart(call, { error: "Not executed: only one change can be made at a time. Propose it again after this one." }))
                } else if (decide === "approve") {
                    const r = await execute(tool, call)
                    if (r.ok) mutated = true
                    actions.push({ name: tool.name, title: tool.title, status: r.ok ? "done" : "failed", ...(r.error ? { error: r.error } : {}) })
                    parts.push(fnResponsePart(call, r.response))
                } else {
                    actions.push({ name: tool.name, title: tool.title, status: "declined" })
                    parts.push(fnResponsePart(call, { error: "The admin declined this action." }))
                }
            } else {
                parts.push(fnResponsePart(call, (await execute(tool, call)).response))
            }
        }
        history.push({ role: "user", parts })
        return {}
    }

    if (decision) {
        if (!last || last.role !== "model" || !lastCalls.some((c) => getAdminTool(c.name)?.kind === "write")) {
            throw new AssistantRequestError("No pending action to decide on")
        }
        await answerCalls(last, decision)
    } else {
        if (lastCalls.length > 0) throw new AssistantRequestError("A pending action must be approved or rejected first")
        history.push({ role: "user", parts: [{ text: message! }] })
    }

    const client = getClient(deps)
    const model = deps.model ?? process.env.GOOGLE_LLM_MODEL
    if (!model) throw new Error("GOOGLE_LLM_MODEL is not set")
    const today = (deps.now?.() ?? new Date()).toISOString().slice(0, 10)
    const config = {
        systemInstruction: buildSystemInstruction(today),
        tools: [{ functionDeclarations: getFunctionDeclarations() }],
        automaticFunctionCalling: { disable: true },
    }

    for (let i = 0; i < MAX_ITERATIONS; i++) {
        const res = await client.models.generateContent({ model, contents: history, config })
        const content = res.candidates?.[0]?.content
        if (!content?.parts?.length) throw new Error("Empty response from model")
        const modelContent: Content = { role: "model", parts: content.parts }
        history.push(modelContent)

        const calls = callsOf(modelContent)
        if (calls.length === 0) {
            return { status: "reply", history, text: textOf(modelContent) || "Done.", mutated, actions }
        }

        const { pending } = await answerCalls(modelContent, "none")
        if (pending) {
            const tool = getAdminTool(pending.name)!
            return { status: "confirm", history, pending: { name: pending.name, title: tool.title, args: pending.args }, mutated, actions }
        }
    }

    const text = "I could not finish that request. Please try again with a more specific instruction."
    history.push({ role: "model", parts: [{ text }] })
    return { status: "reply", history, text, mutated, actions }
}
