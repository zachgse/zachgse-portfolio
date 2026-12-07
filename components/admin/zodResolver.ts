import type { FieldErrors, FieldValues, Resolver } from "react-hook-form"
import type { ZodType } from "zod"

type Node = Record<string, unknown>

/**
 * Minimal react-hook-form resolver for Zod. `prepare` maps the raw form values to the
 * shape the schema expects (e.g. "" to null); the raw values are what RHF keeps.
 */
export const zodResolver =
    <T extends FieldValues>(schema: ZodType, prepare?: (values: T) => unknown): Resolver<T> =>
    async (values) => {
        const result = schema.safeParse(prepare ? prepare(values) : values)
        if (result.success) return { values, errors: {} }

        const errors: Node = {}
        for (const issue of result.error.issues) {
            const path = issue.path.length ? issue.path.map(String) : ["root"]
            let node = errors
            path.slice(0, -1).forEach((key) => {
                node = (node[key] ??= {}) as Node
            })
            const leaf = path[path.length - 1]
            if (!(leaf in node)) node[leaf] = { type: issue.code, message: issue.message }
        }
        return { values: {}, errors: errors as FieldErrors<T> }
    }
