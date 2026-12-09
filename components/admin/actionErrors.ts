import "server-only"
import { ConflictError, NotFoundError, ValidationError } from "@/db/queries"
import type { ActionResult } from "./types"

/** Maps data-layer errors to an ActionResult (same behaviour as the Certifications actions). */
export const toActionError = (err: unknown, noun: string, verb = "save"): ActionResult => {
    if (err instanceof ValidationError) {
        return { fieldErrors: err.fieldErrors, formError: err.formErrors[0] ?? "Please fix the errors below" }
    }
    if (err instanceof ConflictError) {
        return { fieldErrors: err.field ? { [err.field]: [err.message] } : undefined, formError: err.message }
    }
    if (err instanceof NotFoundError) return { formError: `${noun} not found` }
    return { formError: `Could not ${verb} the ${noun.toLowerCase()}. Please try again.` }
}

/** Parses the id from a toggle FormData; null when invalid. */
export const parseToggle = (formData: FormData): { id: number; active: boolean } | null => {
    const id = Number(formData.get("id"))
    if (!Number.isSafeInteger(id) || id <= 0) return null
    return { id, active: formData.get("active") === "true" }
}
