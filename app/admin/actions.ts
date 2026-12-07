"use server"

import { redirect } from "next/navigation"
import { createAdminSupabase, requireAdmin } from "@/lib/auth"

export const logout = async () => {
    await requireAdmin()
    const supabase = await createAdminSupabase()
    await supabase.auth.signOut()
    redirect("/admin/login")
}
