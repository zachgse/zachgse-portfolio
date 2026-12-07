"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { createAdminSupabase, isAdminEmail } from "@/lib/auth"

export type LoginState = { error: string | null }

const GENERIC_ERROR = "Invalid email or password"

const loginSchema = z.object({
    email: z.string().trim().max(254).pipe(z.email()),
    password: z.string().min(8).max(128),
})

export const login = async (_prev: LoginState, formData: FormData): Promise<LoginState> => {
    const parsed = loginSchema.safeParse({
        email: formData.get("email"),
        password: formData.get("password"),
    })
    if (!parsed.success) return { error: GENERIC_ERROR }

    const { email, password } = parsed.data
    if (!isAdminEmail(email)) return { error: GENERIC_ERROR }

    const supabase = await createAdminSupabase()
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error || !data.user) return { error: GENERIC_ERROR }

    if (!isAdminEmail(data.user.email)) {
        await supabase.auth.signOut()
        return { error: GENERIC_ERROR }
    }

    redirect("/admin")
}
