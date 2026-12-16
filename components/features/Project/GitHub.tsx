import { SiGithub } from "react-icons/si";
import { z } from "zod";
import { socialLinks } from "@/utils/site";

const username = socialLinks.github.split("/").pop() ?? "zachgse";

// GitHub GraphQL API: the profile's contribution calendar for the last year.
// Needs the server-only GITHUB_TOKEN (a token with no extra permissions is enough for public data).
const query = `query($login: String!) {
    user(login: $login) {
        contributionsCollection {
            contributionCalendar {
                totalContributions
                weeks { contributionDays { date contributionCount contributionLevel } }
            }
        }
    }
}`;

const levels = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"] as const;

const responseSchema = z.object({
    data: z.object({
        user: z.object({
            contributionsCollection: z.object({
                contributionCalendar: z.object({
                    totalContributions: z.number(),
                    weeks: z.array(z.object({
                        contributionDays: z.array(z.object({
                            date: z.string(),
                            contributionCount: z.number(),
                            contributionLevel: z.enum(levels),
                        })),
                    })),
                }),
            }),
        }),
    }),
});

type Day = { date: string; count: number; level: number };

const getContributions = async() => {
    const token = process.env.GITHUB_TOKEN;
    if (!token) return null;
    try {
        const res = await fetch("https://api.github.com/graphql", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ query, variables: { login: username } }),
            next: { revalidate: 60 * 60 * 6 },
        });
        if (!res.ok) return null;
        const calendar = responseSchema.parse(await res.json()).data.user.contributionsCollection.contributionCalendar;
        const contributions: Day[] = calendar.weeks.flatMap((week) => week.contributionDays.map((day) => ({
            date: day.date,
            count: day.contributionCount,
            level: levels.indexOf(day.contributionLevel),
        })));
        return { total: calendar.totalContributions, contributions };
    } catch {
        return null;
    }
};

// GitHub's own palette, light and dark.
const levelClass = [
    "fill-[#ebedf0] dark:fill-[#2d333b]",
    "fill-[#9be9a8] dark:fill-[#0e4429]",
    "fill-[#40c463] dark:fill-[#006d32]",
    "fill-[#30a14e] dark:fill-[#26a641]",
    "fill-[#216e39] dark:fill-[#39d353]",
];

const CELL = 10;
const GAP = 2;
const STEP = CELL + GAP;
const TOP = 14; // room for month labels
const SCALE = 1.25; // rendered size: 12.5px cells

// "YYYY-MM-DD" parsed in UTC so the weekday and month never shift with the server timezone.
const toDate = (date: string) => new Date(`${date}T00:00:00Z`);

const formatDay = (date: string) =>
    toDate(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// Group days into Sunday-first week columns, like GitHub's calendar.
const toWeeks = (days: Day[]) => {
    const weeks: (Day | null)[][] = [];
    let week: (Day | null)[] = Array(toDate(days[0]?.date ?? "1970-01-04").getUTCDay()).fill(null);
    for (const day of days) {
        week.push(day);
        if (week.length === 7) {
            weeks.push(week);
            week = [];
        }
    }
    if (week.length) weeks.push(week);
    return weeks;
};

const GitHub = async() => {
    const data = await getContributions();
    const weeks = data ? toWeeks(data.contributions) : [];
    const width = weeks.length * STEP - GAP;
    const height = TOP + 7 * STEP - GAP;

    // A month label over the first week that starts in that month (skipped if it would collide with the previous one).
    const months: { x: number; label: string }[] = [];
    weeks.forEach((week, i) => {
        const first = week.find(Boolean);
        if (!first) return;
        const d = toDate(first.date);
        if (d.getUTCDate() > 7) return;
        const x = i * STEP;
        if (months.length && x - months[months.length - 1].x < STEP * 3) return;
        months.push({ x, label: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }) });
    });

    return (
        <div className="w-full flex flex-col gap-3">
            <div className="flex items-center gap-2">
                <SiGithub size={20}/>
                <h2 className="font-bold text-2xl">Github Activity</h2>
            </div>
            {!data ? (
                <p className="text-sm">
                    Contribution timeline is unavailable right now.{" "}
                    <a href={socialLinks.github} target="_blank" rel="noopener noreferrer" className="underline">View it on GitHub</a>.
                </p>
            ) : (
                <div className="w-fit max-w-full mx-auto flex flex-col gap-3">
                    {/* Drawn at a fixed, readable size and scrolled sideways when the column is narrower.
                        dir="rtl" makes the scroll start at the right end, i.e. on the most recent weeks. */}
                    <div dir="rtl" className="w-full overflow-x-auto pb-2">
                    <svg
                        style={{ direction: "ltr" }}
                        viewBox={`0 0 ${width} ${height}`}
                        width={width * SCALE}
                        height={height * SCALE}
                        className="max-w-none"
                        role="img"
                        aria-label={`${data.total} GitHub contributions in the last year`}
                    >
                        {months.map((m) => (
                            <text key={m.x} x={m.x} y={9} className="fill-gray-500 dark:fill-gray-400 text-[8px]">{m.label}</text>
                        ))}
                        {weeks.map((week, i) => week.map((day, j) => day && (
                            <rect
                                key={day.date}
                                x={i * STEP}
                                y={TOP + j * STEP}
                                width={CELL}
                                height={CELL}
                                rx={2}
                                className={levelClass[day.level]}
                            >
                                <title>{`${day.count === 0 ? "No" : day.count} contribution${day.count === 1 ? "" : "s"} on ${formatDay(day.date)}`}</title>
                            </rect>
                        )))}
                    </svg>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <a href={socialLinks.github} target="_blank" rel="noopener noreferrer" className="hover:underline">
                            <span className="font-semibold">{data.total}</span> contributions in the last year
                        </a>
                        <div className="flex items-center gap-1 text-gray-400 dark:text-white" aria-hidden="true">
                            Less
                            <svg width={5 * STEP - GAP} height={CELL} viewBox={`0 0 ${5 * STEP - GAP} ${CELL}`}>
                                {levelClass.map((cls, i) => (
                                    <rect key={i} x={i * STEP} y={0} width={CELL} height={CELL} rx={2} className={cls}/>
                                ))}
                            </svg>
                            More
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default GitHub;
