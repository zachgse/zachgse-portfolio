import "server-only";
import { unstable_cache } from "next/cache";
import { and, count, desc, eq } from "drizzle-orm";
import { db, projects } from "@/db";
import { projectInsertSchema, projectUpdateSchema } from "@/db/validation";
import type { ProjectType } from "@/utils/types";
import {
    DatabaseError,
    activeSchema,
    emptyPatchError,
    NotFoundError,
    PROJECTS_TAG,
    PUBLIC_REVALIDATE_SECONDS,
    idSchema,
    invalidate,
    listOptionsSchema,
    parseOrThrow,
    retryOnTimeout,
    toDbError,
    type ListOptions,
} from "./errors";



const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CONFLICTS = {
    projects_slug_unique: { message: "A project with this slug already exists", field: "slug" },
};

async function run<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await retryOnTimeout(fn);
    } catch (err) {
        throw toDbError(err, CONFLICTS);
    }
}

// ---- uncached readers (used directly for admin, and wrapped for public) ----

async function queryList(includeInactive: boolean, limit?: number, offset?: number): Promise<ProjectType[]> {
    return run(async () => {
        const q = db
            .select()
            .from(projects)
            .where(includeInactive ? undefined : eq(projects.is_active, true))
            .orderBy(desc(projects.developed_at), desc(projects.id))
            .$dynamic();
        if (limit !== undefined) q.limit(limit);
        if (offset !== undefined) {
            // Postgres allows OFFSET without LIMIT, drizzle needs a limit call first
            if (limit === undefined) q.limit(Number.MAX_SAFE_INTEGER);
            q.offset(offset);
        }
        return (await q) as ProjectType[];
    });
}

async function queryBySlug(slug: string, includeInactive: boolean): Promise<ProjectType | null> {
    return run(async () => {
        const rows = await db
            .select()
            .from(projects)
            .where(
                includeInactive
                    ? eq(projects.slug, slug)
                    : and(eq(projects.slug, slug), eq(projects.is_active, true)),
            )
            .limit(1);
        return (rows[0] as ProjectType | undefined) ?? null;
    });
}

async function queryCount(includeInactive: boolean): Promise<number> {
    return run(async () => {
        const rows = await db
            .select({ value: count() })
            .from(projects)
            .where(includeInactive ? undefined : eq(projects.is_active, true));
        return Number(rows[0]?.value ?? 0);
    });
}

// ---- cached public variants (tagged; invalidated by every write) ----

const cacheOpts = { tags: [PROJECTS_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS };
const cachedList = unstable_cache(
    (limit: number | null, offset: number | null) => queryList(false, limit ?? undefined, offset ?? undefined),
    ["projects:list"],
    cacheOpts,
);
const cachedBySlug = unstable_cache((slug: string) => queryBySlug(slug, false), ["projects:slug"], cacheOpts);
const cachedCount = unstable_cache(() => queryCount(false), ["projects:count"], cacheOpts);

// ---- public API ----

/** Ordered by developed_at desc, id desc. Public calls (default) are cached. */
export async function listProjects(options: ListOptions = {}): Promise<ProjectType[]> {
    const o = parseOrThrow(listOptionsSchema, options);
    if (o.includeInactive) return queryList(true, o.limit, o.offset);
    return cachedList(o.limit ?? null, o.offset ?? null);
}

/** Returns null for malformed or unknown slugs. */
export async function getProjectBySlug(
    slug: string,
    options: { includeInactive?: boolean } = {},
): Promise<ProjectType | null> {
    if (typeof slug !== "string" || slug.length > 100 || !SLUG_RE.test(slug)) return null;
    if (options.includeInactive) return queryBySlug(slug, true);
    return cachedBySlug(slug);
}

/** Admin use: includes inactive rows, never cached. */
export async function getProjectById(id: number): Promise<ProjectType | null> {
    const pid = parseOrThrow(idSchema, id);
    return run(async () => {
        const rows = await db.select().from(projects).where(eq(projects.id, pid)).limit(1);
        return (rows[0] as ProjectType | undefined) ?? null;
    });
}

export async function countProjects(options: { includeInactive?: boolean } = {}): Promise<number> {
    if (options.includeInactive) return queryCount(true);
    return cachedCount();
}

export async function createProject(input: unknown): Promise<ProjectType> {
    const values = parseOrThrow(projectInsertSchema, input);
    const rows = await run(() => db.insert(projects).values(values).returning());
    if (!rows[0]) throw new DatabaseError();
    invalidate(PROJECTS_TAG);
    return rows[0] as ProjectType;
}

export async function updateProject(id: number, input: unknown): Promise<ProjectType> {
    const pid = parseOrThrow(idSchema, id);
    const patch = parseOrThrow(projectUpdateSchema, input);
    // Only fields actually present in the patch
    const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(set).length === 0) {
        throw emptyPatchError();
    }
    const rows = await run(() => db.update(projects).set(set).where(eq(projects.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Project");
    invalidate(PROJECTS_TAG);
    return rows[0] as ProjectType;
}

export async function setProjectActive(id: number, active: boolean): Promise<ProjectType> {
    const pid = parseOrThrow(idSchema, id);
    const is_active = parseOrThrow(activeSchema, active);
    const rows = await run(() =>
        db.update(projects).set({ is_active }).where(eq(projects.id, pid)).returning(),
    );
    if (!rows[0]) throw new NotFoundError("Project");
    invalidate(PROJECTS_TAG);
    return rows[0] as ProjectType;
}
