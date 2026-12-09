"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth"
import { upsertProfile } from "@/db/queries"
import { toActionError } from "@/components/admin/actionErrors"
import type { ActionResult } from "@/components/admin/types"

/** Saves the singleton About profile (name, photo, email, bio). Returns { ok: true } on success. */
export const saveProfile = async (input: unknown): Promise<ActionResult> => {
    await requireAdmin()

    try {
        await upsertProfile(input)
    } catch (err) {
        return toActionError(err, "Profile")
    }
    revalidatePath("/admin/about")
    return { ok: true }
}
