import "server-only";
import { unstable_cache } from "next/cache";
import { asc, count, eq } from "drizzle-orm";
import { db, skills } from "@/db";
import { skillInsertSchema, skillUpdateSchema } from "@/db/validation";
import type { SkillType } from "@/utils/types";
import {
    DatabaseError,
    activeSchema,
    emptyPatchError,
    NotFoundError,
    SKILLS_TAG,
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

async function queryList(includeInactive: boolean): Promise<SkillType[]> {
    return run(async () => {
        const rows = await db
            .select()
            .from(skills)
            .where(includeInactive ? undefined : eq(skills.is_active, true))
            .orderBy(asc(skills.row), asc(skills.sort_order), asc(skills.id));
        return rows as SkillType[];
    });
}

async function queryCount(includeInactive: boolean): Promise<number> {
    return run(async () => {
        const rows = await db
            .select({ value: count() })
            .from(skills)
            .where(includeInactive ? undefined : eq(skills.is_active, true));
        return Number(rows[0]?.value ?? 0);
    });
}

// ---- cached public variants (tagged; invalidated by every write) ----

const cacheOpts = { tags: [SKILLS_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS };
const cachedList = unstable_cache(() => queryList(false), ["skills:list"], cacheOpts);
const cachedCount = unstable_cache(() => queryCount(false), ["skills:count"], cacheOpts);

// ---- public API ----

/** Ordered by row, sort_order, id. Public calls (default) are cached; includeInactive is admin-only and uncached. */
export async function listSkills(options: { includeInactive?: boolean } = {}): Promise<SkillType[]> {
    if (options.includeInactive) return queryList(true);
    return cachedList();
}

/** Admin use: includes inactive rows, never cached. */
export async function getSkillById(id: number): Promise<SkillType | null> {
    const pid = parseOrThrow(idSchema, id);
    return run(async () => {
        const rows = await db.select().from(skills).where(eq(skills.id, pid)).limit(1);
        return (rows[0] as SkillType | undefined) ?? null;
    });
}

export async function countSkills(options: { includeInactive?: boolean } = {}): Promise<number> {
    if (options.includeInactive) return queryCount(true);
    return cachedCount();
}

export async function createSkill(input: unknown): Promise<SkillType> {
    const values = parseOrThrow(skillInsertSchema, input);
    const rows = await run(() => db.insert(skills).values(values).returning());
    if (!rows[0]) throw new DatabaseError();
    invalidate(SKILLS_TAG);
    return rows[0] as SkillType;
}

export async function updateSkill(id: number, input: unknown): Promise<SkillType> {
    const pid = parseOrThrow(idSchema, id);
    const patch = parseOrThrow(skillUpdateSchema, input);
    const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(set).length === 0) throw emptyPatchError();
    const rows = await run(() => db.update(skills).set(set).where(eq(skills.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Skill");
    invalidate(SKILLS_TAG);
    return rows[0] as SkillType;
}

export async function setSkillActive(id: number, active: boolean): Promise<SkillType> {
    const pid = parseOrThrow(idSchema, id);
    const is_active = parseOrThrow(activeSchema, active);
    const rows = await run(() => db.update(skills).set({ is_active }).where(eq(skills.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Skill");
    invalidate(SKILLS_TAG);
    return rows[0] as SkillType;
}

/** Hard delete. Throws NotFoundError when the row does not exist. */
export async function deleteSkill(id: number): Promise<void> {
    const pid = parseOrThrow(idSchema, id);
    const rows = await run(() => db.delete(skills).where(eq(skills.id, pid)).returning({ id: skills.id }));
    if (!rows[0]) throw new NotFoundError("Skill");
    invalidate(SKILLS_TAG);
}
