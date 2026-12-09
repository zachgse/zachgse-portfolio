"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import { NotFoundError, createExpertise, deleteExpertise, setExpertiseActive, updateExpertise } from "@/db/queries"
import { parseToggle, toActionError } from "@/components/admin/actionErrors"
import type { ActionResult } from "@/components/admin/types"

/** Create (id === null) or update an expertise entry. Returns { ok: true } on success. */
export const saveExpertise = async (id: number | null, input: unknown): Promise<ActionResult> => {
    await requireAdmin()

    try {
        if (id === null) await createExpertise(input)
        else await updateExpertise(id, input)
    } catch (err) {
        return toActionError(err, "Expertise")
    }
    revalidatePath("/admin/expertise")
    return { ok: true }
}

export const toggleExpertiseActive = async (formData: FormData): Promise<void> => {
    await requireAdmin()
    const parsed = parseToggle(formData)
    if (!parsed) return
    try {
        await setExpertiseActive(parsed.id, parsed.active)
    } catch (err) {
        if (!(err instanceof NotFoundError)) throw err
    }
}

export const removeExpertise = async (id: number): Promise<ActionResult> => {
    await requireAdmin()
    try {
        await deleteExpertise(id)
    } catch (err) {
        return toActionError(err, "Expertise", "delete")
    }
    revalidatePath("/admin/expertise")
    return { ok: true }
}
