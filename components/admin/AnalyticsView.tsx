"use client"

import Link from "next/link"
import CountUp from "react-countup"
import clsx from "clsx"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"
import { Eye, TrendingUp, Users, type LucideIcon } from "lucide-react"
import Card from "@/components/reusable/Card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { AnalyticsRange, AnalyticsSummary, BreakdownRow } from "@/lib/analytics"

const chartConfig = {
    pageviews: { label: "Page views", color: "#0077b6" },
    visitors: { label: "Visitors", color: "#7b2ff7" },
} satisfies ChartConfig

const RANGES: AnalyticsRange[] = ["7d", "30d"]

// Pure formatting (kept local: the lib module is server-only).
const delta = (current: number, previous: number | undefined): number | null =>
    previous && previous > 0 ? Math.round(((current - previous) / previous) * 100) : null

const shortDate = (value: string) =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

type KpiProps = {
    icon: LucideIcon
    gradient: string
    value: number
    label: string
    change: number | null
}

const Kpi = ({ icon: KpiIcon, gradient, value, label, change }: KpiProps) => (
    <div className="bg-[#f2f1f6] dark:bg-[#313131] min-w-0 rounded-lg flex flex-col gap-4 p-4">
        <div className="flex flex-nowrap items-center gap-3">
            <div className={clsx("shrink-0 text-white rounded-xl p-2 bg-linear-to-r", gradient)}>
                <KpiIcon size={24} />
            </div>
            <CountUp start={0} end={value} duration={2.5} separator="," className="text-4xl font-bold leading-none" />
        </div>
        <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{label}</p>
            {change !== null && (
                <p className={clsx(
                    "text-xs font-medium",
                    change >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400",
                )}>
                    {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% vs previous period
                </p>
            )}
        </div>
    </div>
)

const TopList = ({ title, rows }: { title: string; rows: BreakdownRow[] }) => {
    const max = Math.max(1, ...rows.map((r) => r.pageviews))
    return (
        <div className="bg-[#f2f1f6] dark:bg-[#313131] rounded-lg p-4 min-w-0">
            <h3 className="font-semibold text-sm mb-3">{title}</h3>
            {rows.length === 0 ? (
                <p className="text-xs opacity-60">No data</p>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {rows.map((r) => (
                        <li key={r.label} className="relative flex items-center justify-between gap-3 rounded px-2 py-1 text-sm overflow-hidden">
                            <span
                                aria-hidden
                                className="absolute inset-y-0 left-0 bg-sky-200 dark:bg-sky-900/60"
                                style={{ width: `${(r.pageviews / max) * 100}%` }}
                            />
                            <span className="relative truncate" title={r.label}>{r.label}</span>
                            <span className="relative shrink-0 font-medium tabular-nums">{r.pageviews.toLocaleString("en-US")}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

const AnalyticsView = ({ range, data }: { range: AnalyticsRange; data: AnalyticsSummary }) => {
    const empty = data.totals.pageviews === 0 && data.totals.visitors === 0

    return (
        <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <TrendingUp size={20} />
                    <h2 className="font-bold text-2xl">Analytics</h2>
                </div>
                <div className="inline-flex rounded-lg bg-[#f2f1f6] dark:bg-[#313131] p-1 text-sm">
                    {RANGES.map((r) => (
                        <Link
                            key={r}
                            href={`?range=${r}`}
                            scroll={false}
                            aria-current={r === range ? "true" : undefined}
                            className={clsx(
                                "rounded-md px-3 py-1 font-medium transition",
                                r === range
                                    ? "bg-white text-black shadow dark:bg-[#212121] dark:text-white"
                                    : "opacity-60 hover:opacity-100",
                            )}
                        >
                            {r === "7d" ? "7 days" : "30 days"}
                        </Link>
                    ))}
                </div>
            </div>

            {empty ? (
                <p className="text-sm opacity-70 py-8 text-center">No visits recorded yet</p>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-4">
                        <Kpi icon={Eye} gradient="from-[#0077b6] to-[#b6dce3]" label="Page views"
                            value={data.totals.pageviews}
                            change={delta(data.totals.pageviews, data.previous?.pageviews)} />
                        <Kpi icon={Users} gradient="from-[#7b2ff7] to-[#d5b8ff]" label="Daily visitors"
                            value={data.totals.visitors}
                            change={delta(data.totals.visitors, data.previous?.visitors)} />
                    </div>

                    <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
                        <AreaChart data={data.daily} margin={{ left: 8, right: 8 }}>
                            <CartesianGrid vertical={false} />
                            <XAxis
                                dataKey="date"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={8}
                                minTickGap={24}
                                tickFormatter={shortDate}
                            />
                            <ChartTooltip
                                content={<ChartTooltipContent labelFormatter={(v) => shortDate(String(v))} />}
                            />
                            <Area dataKey="pageviews" type="monotone" stroke="#0077b6" fill="#0077b6" fillOpacity={0.2} />
                            <Area dataKey="visitors" type="monotone" stroke="#7b2ff7" fill="#7b2ff7" fillOpacity={0.2} />
                        </AreaChart>
                    </ChartContainer>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <TopList title="Pages" rows={data.topPages} />
                        <TopList title="Referrers" rows={data.topReferrers} />
                        <TopList title="Countries" rows={data.countries} />
                        <TopList title="Devices" rows={data.devices} />
                    </div>
                </>
            )}

            <a
                href="https://vercel.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="self-end text-xs opacity-60 hover:opacity-100"
            >
                Open in Vercel →
            </a>
        </Card>
    )
}

export default AnalyticsView
