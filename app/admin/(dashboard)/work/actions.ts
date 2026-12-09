"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import {
    NotFoundError,
    createWorkExperience,
    deleteWorkExperience,
    setWorkExperienceActive,
    updateWorkExperience,
} from "@/db/queries"
import { parseToggle, toActionError } from "@/components/admin/actionErrors"
import type { ActionResult } from "@/components/admin/types"

/** Create (id === null) or update a work experience. ended_at null means Present. */
export const saveWorkExperience = async (id: number | null, input: unknown): Promise<ActionResult> => {
    await requireAdmin()

    try {
        if (id === null) await createWorkExperience(input)
        else await updateWorkExperience(id, input)
    } catch (err) {
        return toActionError(err, "Work experience")
    }
    revalidatePath("/admin/work")
    return { ok: true }
}

export const toggleWorkExperienceActive = async (formData: FormData): Promise<void> => {
    await requireAdmin()
    const parsed = parseToggle(formData)
    if (!parsed) return
    try {
        await setWorkExperienceActive(parsed.id, parsed.active)
    } catch (err) {
        if (!(err instanceof NotFoundError)) throw err
    }
}

export const removeWorkExperience = async (id: number): Promise<ActionResult> => {
    await requireAdmin()
    try {
        await deleteWorkExperience(id)
    } catch (err) {
        return toActionError(err, "Work experience", "delete")
    }
    revalidatePath("/admin/work")
    return { ok: true }
}
