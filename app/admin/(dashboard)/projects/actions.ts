"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import {
    ConflictError,
    NotFoundError,
    ValidationError,
    createProject,
    setProjectActive,
    updateProject,
} from "@/db/queries"
import type { ActionResult } from "@/components/admin/types"

/** Create (id === null) or update a project. Returns { ok: true } on success. */
export const saveProject = async (id: number | null, input: unknown): Promise<ActionResult> => {
    await requireAdmin()

    try {
        if (id === null) await createProject(input)
        else await updateProject(id, input)
    } catch (err) {
        if (err instanceof ValidationError) {
            return { fieldErrors: err.fieldErrors, formError: err.formErrors[0] ?? "Please fix the errors below" }
        }
        if (err instanceof ConflictError) {
            return { fieldErrors: err.field ? { [err.field]: [err.message] } : undefined, formError: err.message }
        }
        if (err instanceof NotFoundError) return { formError: "Project not found" }
        return { formError: "Could not save the project. Please try again." }
    }
    revalidatePath("/admin/projects")
    return { ok: true }
}

export const toggleProjectActive = async (formData: FormData): Promise<void> => {
    await requireAdmin()
    const id = Number(formData.get("id"))
    const active = formData.get("active") === "true"
    if (!Number.isSafeInteger(id) || id <= 0) return
    try {
        await setProjectActive(id, active)
    } catch (err) {
        if (!(err instanceof NotFoundError)) throw err
    }
}
