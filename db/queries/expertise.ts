import "server-only";
import { unstable_cache } from "next/cache";
import { asc, count, eq } from "drizzle-orm";
import { db, expertise } from "@/db";
import { expertiseInsertSchema, expertiseUpdateSchema } from "@/db/validation";
import type { ExpertiseType } from "@/utils/types";
import {
    DatabaseError,
    activeSchema,
    emptyPatchError,
    NotFoundError,
    EXPERTISE_TAG,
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

async function queryList(includeInactive: boolean): Promise<ExpertiseType[]> {
    return run(async () => {
        const rows = await db
            .select()
            .from(expertise)
            .where(includeInactive ? undefined : eq(expertise.is_active, true))
            .orderBy(asc(expertise.sort_order), asc(expertise.id));
        return rows as ExpertiseType[];
    });
}

async function queryCount(includeInactive: boolean): Promise<number> {
    return run(async () => {
        const rows = await db
            .select({ value: count() })
            .from(expertise)
            .where(includeInactive ? undefined : eq(expertise.is_active, true));
        return Number(rows[0]?.value ?? 0);
    });
}

// ---- cached public variants (tagged; invalidated by every write) ----

const cacheOpts = { tags: [EXPERTISE_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS };
const cachedList = unstable_cache(() => queryList(false), ["expertise:list"], cacheOpts);
const cachedCount = unstable_cache(() => queryCount(false), ["expertise:count"], cacheOpts);

// ---- public API ----

/** Ordered by sort_order, id. Public calls (default) are cached; includeInactive is admin-only and uncached. */
export async function listExpertise(options: { includeInactive?: boolean } = {}): Promise<ExpertiseType[]> {
    if (options.includeInactive) return queryList(true);
    return cachedList();
}

/** Admin use: includes inactive rows, never cached. */
export async function getExpertiseById(id: number): Promise<ExpertiseType | null> {
    const pid = parseOrThrow(idSchema, id);
    return run(async () => {
        const rows = await db.select().from(expertise).where(eq(expertise.id, pid)).limit(1);
        return (rows[0] as ExpertiseType | undefined) ?? null;
    });
}

export async function countExpertise(options: { includeInactive?: boolean } = {}): Promise<number> {
    if (options.includeInactive) return queryCount(true);
    return cachedCount();
}

export async function createExpertise(input: unknown): Promise<ExpertiseType> {
    const values = parseOrThrow(expertiseInsertSchema, input);
    const rows = await run(() => db.insert(expertise).values(values).returning());
    if (!rows[0]) throw new DatabaseError();
    invalidate(EXPERTISE_TAG);
    return rows[0] as ExpertiseType;
}

export async function updateExpertise(id: number, input: unknown): Promise<ExpertiseType> {
    const pid = parseOrThrow(idSchema, id);
    const patch = parseOrThrow(expertiseUpdateSchema, input);
    const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(set).length === 0) throw emptyPatchError();
    const rows = await run(() => db.update(expertise).set(set).where(eq(expertise.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Expertise");
    invalidate(EXPERTISE_TAG);
    return rows[0] as ExpertiseType;
}

export async function setExpertiseActive(id: number, active: boolean): Promise<ExpertiseType> {
    const pid = parseOrThrow(idSchema, id);
    const is_active = parseOrThrow(activeSchema, active);
    const rows = await run(() => db.update(expertise).set({ is_active }).where(eq(expertise.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Expertise");
    invalidate(EXPERTISE_TAG);
    return rows[0] as ExpertiseType;
}

/** Hard delete. Throws NotFoundError when the row does not exist. */
export async function deleteExpertise(id: number): Promise<void> {
    const pid = parseOrThrow(idSchema, id);
    const rows = await run(() => db.delete(expertise).where(eq(expertise.id, pid)).returning({ id: expertise.id }));
    if (!rows[0]) throw new NotFoundError("Expertise");
    invalidate(EXPERTISE_TAG);
}
