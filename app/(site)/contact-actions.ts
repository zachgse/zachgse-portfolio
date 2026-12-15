"use server"

import { headers } from "next/headers"
import { isRateLimited, sendTelegramMessage } from "@/lib/contact"
import { contactSchema, type ContactResult } from "@/utils/contact"

/** Validates the contact form and forwards it to Telegram. */
export const sendContactMessage = async (input: unknown): Promise<ContactResult> => {
    const parsed = contactSchema.safeParse(input)
    if (!parsed.success) {
        const fieldErrors = parsed.error.flatten().fieldErrors
        return { ok: false, fieldErrors, formError: "Please check the highlighted fields." }
    }

    // Honeypot filled: pretend it worked so bots learn nothing.
    if (parsed.data.website) return { ok: true }

    const h = await headers()
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown"
    if (isRateLimited(ip)) {
        return { ok: false, formError: "You've sent a few messages already. Please try again in a few minutes." }
    }

    const { name, email, message } = parsed.data
    const sent = await sendTelegramMessage({ name, email, message })
    if (!sent) {
        return { ok: false, formError: "Couldn't send your message. Please email me directly instead." }
    }
    return { ok: true }
}
