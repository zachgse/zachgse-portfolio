import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
    AnalyticsError,
    extractRows,
    fillDays,
    getAnalytics,
    getWindows,
    isAnalyticsConfigured,
    normalizeRows,
    percentChange,
    rangeDays,
    resolveRange,
    sumTotals,
    toDateKey,
} from "@/lib/analytics"

const TOKEN = "tok_SECRET_123"

describe("resolveRange / rangeDays / toDateKey", () => {
    it("defaults to 7d", () => {
        expect(resolveRange(undefined)).toBe("7d")
        expect(resolveRange(null)).toBe("7d")
        expect(resolveRange("90d")).toBe("7d")
        expect(resolveRange(["30d"])).toBe("7d")
        expect(resolveRange("30d")).toBe("30d")
        expect(resolveRange("7d")).toBe("7d")
    })
    it("maps days", () => {
        expect(rangeDays("7d")).toBe(7)
        expect(rangeDays("30d")).toBe(30)
    })
    it("formats UTC date keys", () => {
        expect(toDateKey(new Date("2024-03-05T23:59:59.999Z"))).toBe("2024-03-05")
        expect(toDateKey(new Date("2024-03-06T00:00:00.000Z"))).toBe("2024-03-06")
    })
})

describe("getWindows", () => {
    it("7d mid-month", () => {
        expect(getWindows("7d", new Date("2024-10-10T15:00:00Z"))).toEqual({
            days: 7,
            since: "2024-10-04",
            until: "2024-10-10",
            previousSince: "2024-09-27",
            previousUntil: "2024-10-03",
        })
    })
    it("crosses a month boundary", () => {
        const w = getWindows("7d", new Date("2024-03-03T00:00:00Z"))
        expect(w.since).toBe("2024-02-26")
        expect(w.until).toBe("2024-03-03")
        expect(w.previousSince).toBe("2024-02-19")
        expect(w.previousUntil).toBe("2024-02-25")
    })
    it("crosses a year boundary (30d)", () => {
        const w = getWindows("30d", new Date("2025-01-10T12:00:00Z"))
        expect(w.since).toBe("2024-12-12")
        expect(w.until).toBe("2025-01-10")
        expect(w.previousSince).toBe("2024-11-12")
        expect(w.previousUntil).toBe("2024-12-11")
    })
    it("handles leap day", () => {
        const w = getWindows("7d", new Date("2024-03-01T05:00:00Z"))
        expect(w.since).toBe("2024-02-24")
    })
    it("previous window is contiguous with current", () => {
        const w = getWindows("30d", new Date("2024-07-31T23:59:59Z"))
        const next = new Date(`${w.previousUntil}T00:00:00Z`).getTime() + 86_400_000
        expect(toDateKey(new Date(next))).toBe(w.since)
    })
    it("uses UTC, not local time, near midnight", () => {
        expect(getWindows("7d", new Date("2024-10-10T23:59:59Z")).until).toBe("2024-10-10")
        expect(getWindows("7d", new Date("2024-10-11T00:00:00Z")).until).toBe("2024-10-11")
    })
})

describe("extractRows", () => {
    it("returns data array", () => {
        expect(extractRows({ data: [{ a: 1 }] })).toEqual([{ a: 1 }])
    })
    it("returns [] for bad shapes", () => {
        expect(extractRows(null)).toEqual([])
        expect(extractRows({})).toEqual([])
        expect(extractRows({ data: "x" })).toEqual([])
        expect(extractRows({ data: [1, 2] })).toEqual([])
        expect(extractRows("str")).toEqual([])
    })
})

describe("normalizeRows", () => {
    it("sorts desc, applies fallback, clamps counts", () => {
        const rows = normalizeRows(
            [
                { country: "US", pageviews: 5, visitors: 2 },
                { country: "", pageviews: 10, visitors: -3 },
                { country: null, pageviews: "7", visitors: "abc" },
                { country: "  DE  ", pageviews: 1 },
            ],
            "country",
        )
        expect(rows).toEqual([
            { label: "Unknown", pageviews: 10, visitors: 0 },
            { label: "Unknown", pageviews: 7, visitors: 0 },
            { label: "US", pageviews: 5, visitors: 2 },
            { label: "DE", pageviews: 1, visitors: 0 },
        ])
    })
    it("uses a custom fallback", () => {
        expect(normalizeRows([{ referrerHostname: "", pageviews: 1, visitors: 1 }], "referrerHostname", "Direct")[0].label).toBe("Direct")
    })
    it("handles empty input", () => {
        expect(normalizeRows([], "x")).toEqual([])
    })
})

describe("fillDays", () => {
    it("zero-fills gaps and sums same-day rows", () => {
        const out = fillDays(
            [
                { timestamp: "2024-10-02T00:00:00.000Z", pageviews: 3, visitors: 1 },
                { timestamp: "2024-10-02T12:00:00.000Z", pageviews: 2, visitors: 2 },
                { timestamp: "2024-10-04T00:00:00.000Z", pageviews: 4, visitors: 4 },
                { timestamp: "garbage", pageviews: 99, visitors: 99 },
                { pageviews: 99 },
                { timestamp: "2024-09-01T00:00:00.000Z", pageviews: 50, visitors: 50 },
            ],
            "2024-10-01",
            5,
        )
        expect(out).toEqual([
            { date: "2024-10-01", pageviews: 0, visitors: 0 },
            { date: "2024-10-02", pageviews: 5, visitors: 3 },
            { date: "2024-10-03", pageviews: 0, visitors: 0 },
            { date: "2024-10-04", pageviews: 4, visitors: 4 },
            { date: "2024-10-05", pageviews: 0, visitors: 0 },
        ])
    })
    it("crosses month and year boundaries", () => {
        const out = fillDays(
            [{ timestamp: "2025-01-01T00:00:00.000Z", pageviews: 1, visitors: 1 }],
            "2024-12-30",
            4,
        )
        expect(out.map((d) => d.date)).toEqual(["2024-12-30", "2024-12-31", "2025-01-01", "2025-01-02"])
        expect(out[2].pageviews).toBe(1)
    })
    it("includes Feb 29 in leap years", () => {
        const out = fillDays([], "2024-02-28", 3)
        expect(out.map((d) => d.date)).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"])
    })
    it("returns days entries for empty input", () => {
        expect(fillDays([], "2024-10-01", 7)).toHaveLength(7)
    })
})

describe("sumTotals / percentChange", () => {
    it("sums", () => {
        expect(sumTotals([])).toEqual({ pageviews: 0, visitors: 0 })
        expect(sumTotals([{ pageviews: 1, visitors: 2 }, { pageviews: 3, visitors: 4 }])).toEqual({ pageviews: 4, visitors: 6 })
    })
    it("percentChange", () => {
        expect(percentChange(150, 100)).toBe(50)
        expect(percentChange(50, 100)).toBe(-50)
        expect(percentChange(100, 100)).toBe(0)
        expect(percentChange(1, 3)).toBe(-67)
        expect(percentChange(5, 0)).toBeNull()
        expect(percentChange(0, 0)).toBeNull()
    })
})

describe("getAnalytics", () => {
    const env = { ...process.env }
    const fetchMock = vi.fn()

    const ok = (data: unknown[]) => ({ ok: true, status: 200, json: async () => ({ data }) })

    beforeEach(() => {
        process.env.VERCEL_ANALYTICS_TOKEN = TOKEN
        process.env.VERCEL_PROJECT_ID = "prj_123"
        delete process.env.VERCEL_TEAM_ID
        fetchMock.mockReset()
        vi.stubGlobal("fetch", fetchMock)
        vi.useFakeTimers()
        vi.setSystemTime(new Date("2024-10-10T12:00:00Z"))
    })
    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
        process.env = { ...env }
    })

    const urlOf = (call: unknown[]) => new URL(String(call[0]))

    it("isAnalyticsConfigured reflects env", () => {
        expect(isAnalyticsConfigured()).toBe(true)
        delete process.env.VERCEL_ANALYTICS_TOKEN
        expect(isAnalyticsConfigured()).toBe(false)
    })

    it("throws AnalyticsError without calling fetch when unconfigured", async () => {
        delete process.env.VERCEL_PROJECT_ID
        await expect(getAnalytics("7d")).rejects.toBeInstanceOf(AnalyticsError)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it("sends correct URL params and bearer header; no teamId when unset", async () => {
        fetchMock.mockResolvedValue(ok([]))
        await getAnalytics("7d")
        expect(fetchMock).toHaveBeenCalledTimes(6)
        const urls = fetchMock.mock.calls.map(urlOf)
        for (const u of urls) {
            expect(u.origin + u.pathname).toBe("https://api.vercel.com/v1/query/web-analytics/visits/aggregate")
            expect(u.searchParams.get("projectId")).toBe("prj_123")
            expect(u.searchParams.has("teamId")).toBe(false)
        }
        for (const c of fetchMock.mock.calls) {
            expect((c[1] as { headers: Record<string, string> }).headers.Authorization).toBe(`Bearer ${TOKEN}`)
        }
        const bys = urls.map((u) => u.searchParams.get("by")).sort()
        expect(bys).toEqual(["country", "day", "day", "deviceType", "referrerHostname", "requestPath"])
        const current = urls.filter((u) => u.searchParams.get("since") === "2024-10-04")
        expect(current).toHaveLength(5)
        for (const u of current) expect(u.searchParams.get("until")).toBe("2024-10-10")
        const dims = current.filter((u) => u.searchParams.get("by") !== "day")
        for (const u of dims) expect(u.searchParams.get("limit")).toBe("8")
        const prev = urls.find((u) => u.searchParams.get("since") === "2024-09-27")!
        expect(prev.searchParams.get("until")).toBe("2024-10-03")
        expect(prev.searchParams.get("by")).toBe("day")
    })

    it("sends teamId when set", async () => {
        process.env.VERCEL_TEAM_ID = "team_9"
        fetchMock.mockResolvedValue(ok([]))
        await getAnalytics("30d")
        for (const c of fetchMock.mock.calls) expect(urlOf(c).searchParams.get("teamId")).toBe("team_9")
    })

    it("builds a summary from responses", async () => {
        fetchMock.mockImplementation(async (url: URL) => {
            const by = new URL(String(url)).searchParams.get("by")
            const since = new URL(String(url)).searchParams.get("since")
            if (by === "day" && since === "2024-10-04")
                return ok([{ timestamp: "2024-10-10T00:00:00.000Z", pageviews: 10, visitors: 4 }])
            if (by === "day")
                return ok([{ timestamp: "2024-09-30T00:00:00.000Z", pageviews: 5, visitors: 2 }])
            if (by === "country") return ok([{ country: "US", pageviews: 3, visitors: 2 }])
            if (by === "referrerHostname") return ok([{ referrerHostname: "", pageviews: 2, visitors: 1 }])
            return ok([])
        })
        const s = await getAnalytics("7d")
        expect(s.totals).toEqual({ pageviews: 10, visitors: 4 })
        expect(s.previous).toEqual({ pageviews: 5, visitors: 2 })
        expect(s.daily).toHaveLength(7)
        expect(s.daily[6]).toEqual({ date: "2024-10-10", pageviews: 10, visitors: 4 })
        expect(s.countries).toEqual([{ label: "US", pageviews: 3, visitors: 2 }])
        expect(s.topReferrers[0].label).toBe("Direct")
    })

    it("non-2xx throws AnalyticsError with status and no token in message", async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 403, json: async () => ({ error: TOKEN }) })
        const err = await getAnalytics("7d").catch((e) => e)
        expect(err).toBeInstanceOf(AnalyticsError)
        expect(err.status).toBe(403)
        expect(err.message).toContain("403")
        expect(err.message).not.toContain(TOKEN)
        expect(JSON.stringify({ m: err.message, s: err.stack?.split("\n")[0] })).not.toContain(TOKEN)
    })

    it("network error becomes AnalyticsError without the token", async () => {
        fetchMock.mockRejectedValue(new Error(`connect failed with ${TOKEN}`))
        const err = await getAnalytics("7d").catch((e) => e)
        expect(err).toBeInstanceOf(AnalyticsError)
        expect(err.status).toBeNull()
        expect(err.message).not.toContain(TOKEN)
    })

    it("invalid JSON becomes AnalyticsError", async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => {
                throw new SyntaxError("bad")
            },
        })
        const err = await getAnalytics("7d").catch((e) => e)
        expect(err).toBeInstanceOf(AnalyticsError)
        expect(err.status).toBe(200)
    })

    it("failing previous query gives previous null while current succeeds", async () => {
        fetchMock.mockImplementation(async (url: URL) => {
            const u = new URL(String(url))
            if (u.searchParams.get("since") === "2024-09-27") return { ok: false, status: 400, json: async () => ({}) }
            if (u.searchParams.get("by") === "day")
                return ok([{ timestamp: "2024-10-09T00:00:00.000Z", pageviews: 2, visitors: 1 }])
            return ok([])
        })
        const s = await getAnalytics("7d")
        expect(s.previous).toBeNull()
        expect(s.totals.pageviews).toBe(2)
    })

    it("all-zero previous gives previous null", async () => {
        fetchMock.mockResolvedValue(ok([]))
        const s = await getAnalytics("7d")
        expect(s.previous).toBeNull()
        expect(s.totals).toEqual({ pageviews: 0, visitors: 0 })
    })
})
