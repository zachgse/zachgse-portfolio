import Card from "@/components/reusable/Card"
import AnalyticsView from "@/components/admin/AnalyticsView"
import { AnalyticsError, getAnalytics, isAnalyticsConfigured, type AnalyticsRange, type AnalyticsSummary } from "@/lib/analytics"

const AnalyticsPanel = async ({ range }: { range: AnalyticsRange }) => {
    if (!isAnalyticsConfigured()) {
        return (
            <Card className="flex flex-col gap-2">
                <h2 className="font-bold text-2xl">Analytics</h2>
                <p className="text-sm opacity-70">
                    Vercel Web Analytics is not configured. Set <code>VERCEL_ANALYTICS_TOKEN</code> and{" "}
                    <code>VERCEL_PROJECT_ID</code> (and <code>VERCEL_TEAM_ID</code> for a team project) in the
                    environment to show visits here.
                </p>
            </Card>
        )
    }

    let data: AnalyticsSummary
    try {
        data = await getAnalytics(range)
    } catch (e) {
        const detail = e instanceof AnalyticsError && e.status ? ` (status ${e.status})` : ""
        return (
            <Card className="flex flex-col gap-2">
                <h2 className="font-bold text-2xl">Analytics</h2>
                <p className="text-sm text-red-600 dark:text-red-400">
                    Could not load analytics{detail}. Check the token and project ID, then try again.
                </p>
            </Card>
        )
    }
    return <AnalyticsView range={range} data={data} />
}

export default AnalyticsPanel
