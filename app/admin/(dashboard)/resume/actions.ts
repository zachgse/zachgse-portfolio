"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import { NotFoundError, createResume, deleteResume, setCurrentResume, updateResume } from "@/db/queries"
import { toActionError } from "@/components/admin/actionErrors"
import type { ActionResult } from "@/components/admin/types"

/** Create (id === null) or edit label/file of a resume. On create, is_active: true makes it the current one. */
export const saveResume = async (id: number | null, input: unknown): Promise<ActionResult> => {
    await requireAdmin()

    try {
        if (id === null) await createResume(input)
        else await updateResume(id, input)
    } catch (err) {
        return toActionError(err, "Resume")
    }
    revalidatePath("/admin/resume")
    return { ok: true }
}

export const setCurrentResumeAction = async (id: number): Promise<ActionResult> => {
    await requireAdmin()
    try {
        await setCurrentResume(id)
    } catch (err) {
        return toActionError(err, "Resume", "update")
    }
    revalidatePath("/admin/resume")
    return { ok: true }
}

export const removeResume = async (id: number): Promise<ActionResult> => {
    await requireAdmin()
    try {
        await deleteResume(id)
    } catch (err) {
        if (err instanceof NotFoundError) return { formError: "Resume not found" }
        return toActionError(err, "Resume", "delete")
    }
    revalidatePath("/admin/resume")
    return { ok: true }
}
