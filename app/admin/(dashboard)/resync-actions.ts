"use server"

import { requireAdmin } from "@/lib/auth"
import { syncDocuments } from "@/lib/documents"

export type ResyncResult =
    | { ok: true; upserted: number; deleted: number; failed: number; total: number }
    | { ok: false; error: string }

export const resyncChatbot = async (): Promise<ResyncResult> => {
    await requireAdmin()
    try {
        return { ok: true, ...(await syncDocuments()) }
    } catch (err) {
        console.error("[admin] chatbot resync failed:", err)
        return { ok: false, error: "Could not resync the chatbot. Check the server logs and try again." }
    }
}
