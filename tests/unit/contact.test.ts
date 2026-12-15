import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const h = vi.hoisted(() => ({ ip: "1.1.1.1" }))
vi.mock("next/headers", () => ({
    headers: async () => new Headers({ "x-forwarded-for": h.ip }),
}))

import { sendContactMessage } from "@/app/(site)/contact-actions"
import { isRateLimited } from "@/lib/contact"

const valid = { name: "Ada", email: "ada@example.com", message: "Hello Zach, nice portfolio!", website: "" }

describe("sendContactMessage", () => {
    const fetchMock = vi.fn()
    let n = 0

    beforeEach(() => {
        fetchMock.mockReset().mockResolvedValue({ ok: true })
        vi.stubGlobal("fetch", fetchMock)
        vi.stubEnv("TELEGRAM_BOT_TOKEN", "tok")
        vi.stubEnv("TELEGRAM_CHAT_ID", "42")
        h.ip = `10.0.0.${++n}` // fresh rate-limit bucket per test
    })
    afterEach(() => {
        vi.unstubAllGlobals()
        vi.unstubAllEnvs()
    })

    it("sends a valid message to Telegram as plain text", async () => {
        expect(await sendContactMessage(valid)).toEqual({ ok: true })
        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe("https://api.telegram.org/bottok/sendMessage")
        const body = JSON.parse(init.body)
        expect(body.chat_id).toBe("42")
        expect(body.parse_mode).toBeUndefined()
        expect(body.text).toContain("ada@example.com")
    })

    it("returns field errors for invalid input and does not call Telegram", async () => {
        const result = await sendContactMessage({ ...valid, email: "nope", message: "short" })
        expect(result).toMatchObject({ ok: false })
        expect(result.ok === false && result.fieldErrors?.email).toBeTruthy()
        expect(result.ok === false && result.fieldErrors?.message).toBeTruthy()
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("silently succeeds without sending when the honeypot is filled", async () => {
        expect(await sendContactMessage({ ...valid, website: "http://spam" })).toEqual({ ok: true })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("reports a form error when Telegram fails or is not configured", async () => {
        fetchMock.mockResolvedValue({ ok: false })
        expect(await sendContactMessage(valid)).toMatchObject({ ok: false, formError: expect.any(String) })
        vi.stubEnv("TELEGRAM_BOT_TOKEN", "")
        expect(await sendContactMessage(valid)).toMatchObject({ ok: false })
    })

    it("rate limits the fourth message from one IP", async () => {
        for (let i = 0; i < 3; i++) expect(await sendContactMessage(valid)).toEqual({ ok: true })
        expect(await sendContactMessage(valid)).toMatchObject({ ok: false })
        expect(fetchMock).toHaveBeenCalledTimes(3)
    })
})

describe("isRateLimited", () => {
    it("frees the bucket after the window", () => {
        const t = 1_000_000
        expect([1, 2, 3].map(() => isRateLimited("k", t))).toEqual([false, false, false])
        expect(isRateLimited("k", t + 1000)).toBe(true)
        expect(isRateLimited("k", t + 11 * 60 * 1000)).toBe(false)
    })
})
