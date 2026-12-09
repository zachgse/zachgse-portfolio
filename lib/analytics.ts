import "server-only"
import { z } from "zod"

export type AnalyticsRange = "7d" | "30d"

export type DailyPoint = { date: string; pageviews: number; visitors: number }
export type BreakdownRow = { label: string; pageviews: number; visitors: number }
export type Totals = { pageviews: number; visitors: number }

export type AnalyticsSummary = {
    totals: Totals
    previous: Totals | null
    daily: DailyPoint[]
    topPages: BreakdownRow[]
    topReferrers: BreakdownRow[]
    countries: BreakdownRow[]
    devices: BreakdownRow[]
}

export class AnalyticsError extends Error {
    status: number | null
    constructor(message: string, status: number | null = null) {
        super(message)
        this.name = "AnalyticsError"
        this.status = status
    }
}

const API_BASE = "https://api.vercel.com"
const LIST_LIMIT = 8
const DAY_MS = 86_400_000

export const isAnalyticsConfigured = (): boolean =>
    Boolean(process.env.VERCEL_ANALYTICS_TOKEN && process.env.VERCEL_PROJECT_ID)

/** Anything other than "30d" resolves to "7d". */
export const resolveRange = (value: string | string[] | undefined | null): AnalyticsRange =>
    value === "30d" ? "30d" : "7d"

export const rangeDays = (range: AnalyticsRange): number => (range === "30d" ? 30 : 7)

/** UTC calendar day as YYYY-MM-DD. */
export const toDateKey = (d: Date): string => d.toISOString().slice(0, 10)

const addDays = (d: Date, n: number): Date => new Date(d.getTime() + n * DAY_MS)

const startOfUtcDay = (d: Date): Date =>
    new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))

/** Current window = the last N UTC days including today; previous = the N days before that. */
export const getWindows = (range: AnalyticsRange, now: Date = new Date()) => {
    const days = rangeDays(range)
    const today = startOfUtcDay(now)
    const since = addDays(today, -(days - 1))
    return {
        days,
        since: toDateKey(since),
        until: toDateKey(today),
        previousSince: toDateKey(addDays(since, -days)),
        previousUntil: toDateKey(addDays(since, -1)),
    }
}

const toCount = (v: unknown): number => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN
    return Number.isFinite(n) && n > 0 ? n : 0
}

/** Pulls the `data` array out of a response body; returns [] for any unexpected shape. */
export const extractRows = (body: unknown): Record<string, unknown>[] => {
    const parsed = z.object({ data: z.array(z.record(z.string(), z.unknown())) }).safeParse(body)
    return parsed.success ? parsed.data.data : []
}

/** Turns dimension rows into labelled rows, sorted by pageviews desc. Empty values become `fallback`. */
export const normalizeRows = (
    rows: Record<string, unknown>[],
    key: string,
    fallback = "Unknown",
): BreakdownRow[] =>
    rows
        .map((r) => {
            const raw = r[key]
            const label = typeof raw === "string" && raw.trim() ? raw.trim() : fallback
            return { label, pageviews: toCount(r.pageviews), visitors: toCount(r.visitors) }
        })
        .sort((a, b) => b.pageviews - a.pageviews)

/** Maps time rows onto every day from `since` for `days` days, zero-filling gaps (UTC). */
export const fillDays = (rows: Record<string, unknown>[], since: string, days: number): DailyPoint[] => {
    const byDate = new Map<string, { pageviews: number; visitors: number }>()
    for (const r of rows) {
        const ts = r.timestamp
        const date = typeof ts === "string" || typeof ts === "number" ? new Date(ts) : null
        if (!date || Number.isNaN(date.getTime())) continue
        const key = toDateKey(date)
        const prev = byDate.get(key) ?? { pageviews: 0, visitors: 0 }
        byDate.set(key, {
            pageviews: prev.pageviews + toCount(r.pageviews),
            visitors: prev.visitors + toCount(r.visitors),
        })
    }
    const start = new Date(`${since}T00:00:00.000Z`)
    return Array.from({ length: days }, (_, i) => {
        const date = toDateKey(addDays(start, i))
        return { date, ...(byDate.get(date) ?? { pageviews: 0, visitors: 0 }) }
    })
}

// Note: the "visitors" total is the SUM of daily unique visitors, so a person visiting
// on several days is counted several times. It is not a true unique count for the period.
export const sumTotals = (daily: { pageviews: number; visitors: number }[]): Totals =>
    daily.reduce(
        (acc, d) => ({ pageviews: acc.pageviews + d.pageviews, visitors: acc.visitors + d.visitors }),
        { pageviews: 0, visitors: 0 },
    )

/** Percent change vs. previous; null when previous is 0 (undefined delta). */
export const percentChange = (current: number, previous: number): number | null =>
    previous > 0 ? Math.round(((current - previous) / previous) * 100) : null

const query = async (params: Record<string, string>): Promise<unknown> => {
    const url = new URL(`${API_BASE}/v1/query/web-analytics/visits/aggregate`)
    url.searchParams.set("projectId", process.env.VERCEL_PROJECT_ID ?? "")
    if (process.env.VERCEL_TEAM_ID) url.searchParams.set("teamId", process.env.VERCEL_TEAM_ID)
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)

    let res: Response
    try {
        res = await fetch(url, {
            headers: { Authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN ?? ""}` },
            next: { revalidate: 300 },
        })
    } catch {
        throw new AnalyticsError("Could not reach the Vercel API")
    }
    if (!res.ok) throw new AnalyticsError(`Vercel Analytics API responded with ${res.status}`, res.status)
    try {
        return await res.json()
    } catch {
        throw new AnalyticsError("Vercel Analytics API returned an invalid response", res.status)
    }
}

export const getAnalytics = async (range: AnalyticsRange): Promise<AnalyticsSummary> => {
    if (!isAnalyticsConfigured()) throw new AnalyticsError("Analytics is not configured")
    const w = getWindows(range)
    const cur = { since: w.since, until: w.until }
    const dim = (by: string) => query({ by, ...cur, limit: String(LIST_LIMIT) })

    const [dailyBody, pages, referrers, countries, devices, prevBody] = await Promise.all([
        query({ by: "day", ...cur }),
        dim("requestPath"),
        dim("referrerHostname"),
        dim("country"),
        dim("deviceType"),
        // The previous window can be outside the plan's retention; treat any failure as "no delta".
        query({ by: "day", since: w.previousSince, until: w.previousUntil }).catch(() => null),
    ])

    const daily = fillDays(extractRows(dailyBody), w.since, w.days)
    let previous: Totals | null = null
    if (prevBody) {
        const prevDaily = fillDays(extractRows(prevBody), w.previousSince, w.days)
        const t = sumTotals(prevDaily)
        previous = t.pageviews > 0 || t.visitors > 0 ? t : null
    }

    return {
        totals: sumTotals(daily),
        previous,
        daily,
        topPages: normalizeRows(extractRows(pages), "requestPath", "Unknown"),
        topReferrers: normalizeRows(extractRows(referrers), "referrerHostname", "Direct"),
        countries: normalizeRows(extractRows(countries), "country", "Unknown"),
        devices: normalizeRows(extractRows(devices), "deviceType", "Unknown"),
    }
}
