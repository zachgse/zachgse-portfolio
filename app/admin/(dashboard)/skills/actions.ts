"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import { NotFoundError, createSkill, deleteSkill, setSkillActive, updateSkill } from "@/db/queries"
import { parseToggle, toActionError } from "@/components/admin/actionErrors"
import type { ActionResult } from "@/components/admin/types"

/** Create (id === null) or update a skill. Returns { ok: true } on success. */
export const saveSkill = async (id: number | null, input: unknown): Promise<ActionResult> => {
    await requireAdmin()

    try {
        if (id === null) await createSkill(input)
        else await updateSkill(id, input)
    } catch (err) {
        return toActionError(err, "Skill")
    }
    revalidatePath("/admin/skills")
    return { ok: true }
}

export const toggleSkillActive = async (formData: FormData): Promise<void> => {
    await requireAdmin()
    const parsed = parseToggle(formData)
    if (!parsed) return
    try {
        await setSkillActive(parsed.id, parsed.active)
    } catch (err) {
        if (!(err instanceof NotFoundError)) throw err
    }
}

export const removeSkill = async (id: number): Promise<ActionResult> => {
    await requireAdmin()
    try {
        await deleteSkill(id)
    } catch (err) {
        return toActionError(err, "Skill", "delete")
    }
    revalidatePath("/admin/skills")
    return { ok: true }
}
