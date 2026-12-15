import "server-only";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { count, desc, eq } from "drizzle-orm";
import { db, work_experiences } from "@/db";
import { workExperienceInsertSchema, workExperienceUpdateSchema } from "@/db/validation";
import type { WorkExperienceType } from "@/utils/types";
import {
    DatabaseError,
    activeSchema,
    emptyPatchError,
    ValidationError,
    NotFoundError,
    WORK_TAG,
    PUBLIC_REVALIDATE_SECONDS,
    idSchema,
    invalidate,
    parseOrThrow,
    retryOnTimeout,
    toDbError,
} from "./errors";

async function run<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await retryOnTimeout(fn);
    } catch (err) {
        throw toDbError(err);
    }
}

// ---- uncached readers (admin, and wrapped for public) ----

async function queryList(includeInactive: boolean): Promise<WorkExperienceType[]> {
    return run(async () => {
        const rows = await db
            .select()
            .from(work_experiences)
            .where(includeInactive ? undefined : eq(work_experiences.is_active, true))
            .orderBy(desc(work_experiences.started_at), desc(work_experiences.id));
        return rows as WorkExperienceType[];
    });
}

async function queryCount(includeInactive: boolean): Promise<number> {
    return run(async () => {
        const rows = await db
            .select({ value: count() })
            .from(work_experiences)
            .where(includeInactive ? undefined : eq(work_experiences.is_active, true));
        return Number(rows[0]?.value ?? 0);
    });
}

// ---- cached public variants (tagged; invalidated by every write) ----

const cacheOpts = { tags: [WORK_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS };
const cachedList = unstable_cache(() => queryList(false), ["work:list"], cacheOpts);
const cachedCount = unstable_cache(() => queryCount(false), ["work:count"], cacheOpts);

// ---- public API ----

/** Ordered by started_at desc, id desc. Public calls (default) are cached; includeInactive is admin-only and uncached. */
export async function listWorkExperiences(options: { includeInactive?: boolean } = {}): Promise<WorkExperienceType[]> {
    if (options.includeInactive) return queryList(true);
    return cachedList();
}

/** Admin use: includes inactive rows, never cached. */
export async function getWorkExperienceById(id: number): Promise<WorkExperienceType | null> {
    const pid = parseOrThrow(idSchema, id);
    return run(async () => {
        const rows = await db.select().from(work_experiences).where(eq(work_experiences.id, pid)).limit(1);
        return (rows[0] as WorkExperienceType | undefined) ?? null;
    });
}

export async function countWorkExperiences(options: { includeInactive?: boolean } = {}): Promise<number> {
    if (options.includeInactive) return queryCount(true);
    return cachedCount();
}

export async function createWorkExperience(input: unknown): Promise<WorkExperienceType> {
    const values = parseOrThrow(workExperienceInsertSchema, input);
    const rows = await run(() => db.insert(work_experiences).values(values).returning());
    if (!rows[0]) throw new DatabaseError();
    invalidate(WORK_TAG);
    return rows[0] as WorkExperienceType;
}

export async function updateWorkExperience(id: number, input: unknown): Promise<WorkExperienceType> {
    const pid = parseOrThrow(idSchema, id);
    const patch = parseOrThrow(workExperienceUpdateSchema, input);
    const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(set).length === 0) throw emptyPatchError();
    // When only one date is patched, check the order against the stored row.
    if (("started_at" in set) !== ("ended_at" in set)) {
        const current = await getWorkExperienceById(pid);
        if (!current) throw new NotFoundError("Work experience");
        const start = (set.started_at as string | undefined) ?? current.started_at;
        const end = "ended_at" in set ? (set.ended_at as string | null) : current.ended_at;
        if (end && end < start) {
            throw new ValidationError(
                new z.ZodError([
                    {
                        code: "custom",
                        message: "End date must be on or after the start date",
                        path: ["ended_at"],
                        input: end,
                    },
                ]),
            );
        }
    }
    const rows = await run(() => db.update(work_experiences).set(set).where(eq(work_experiences.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Work experience");
    invalidate(WORK_TAG);
    return rows[0] as WorkExperienceType;
}

export async function setWorkExperienceActive(id: number, active: boolean): Promise<WorkExperienceType> {
    const pid = parseOrThrow(idSchema, id);
    const is_active = parseOrThrow(activeSchema, active);
    const rows = await run(() => db.update(work_experiences).set({ is_active }).where(eq(work_experiences.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Work experience");
    invalidate(WORK_TAG);
    return rows[0] as WorkExperienceType;
}

/** Hard delete. Throws NotFoundError when the row does not exist. */
export async function deleteWorkExperience(id: number): Promise<void> {
    const pid = parseOrThrow(idSchema, id);
    const rows = await run(() => db.delete(work_experiences).where(eq(work_experiences.id, pid)).returning({ id: work_experiences.id }));
    if (!rows[0]) throw new NotFoundError("Work experience");
    invalidate(WORK_TAG);
}
