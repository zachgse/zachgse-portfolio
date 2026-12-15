import "server-only";
import { unstable_cache } from "next/cache";
import { desc, eq, ne } from "drizzle-orm";
import { db, resumes } from "@/db";
import { resumeInsertSchema, resumeUpdateSchema } from "@/db/validation";
import type { ResumeType } from "@/utils/types";
import {
    DatabaseError,
    emptyPatchError,
    NotFoundError,
    PUBLIC_REVALIDATE_SECONDS,
    RESUMES_TAG,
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
        throw toDbError(err, {
            resumes_single_current_idx: { message: "Another resume is already current", field: "is_active" },
        });
    }
}

async function queryCurrent(): Promise<ResumeType | null> {
    return run(async () => {
        const rows = await db.select().from(resumes).where(eq(resumes.is_active, true)).limit(1);
        return (rows[0] as ResumeType | undefined) ?? null;
    });
}

const cachedCurrent = unstable_cache(queryCurrent, ["resumes:current"], {
    tags: [RESUMES_TAG],
    revalidate: PUBLIC_REVALIDATE_SECONDS,
});

/** Admin: all resumes (current and old), newest first. Never cached. */
export async function listResumes(): Promise<ResumeType[]> {
    return run(async () => (await db.select().from(resumes).orderBy(desc(resumes.created_at), desc(resumes.id))) as ResumeType[]);
}

/** Admin: never cached. */
export async function getResumeById(id: number): Promise<ResumeType | null> {
    const pid = parseOrThrow(idSchema, id);
    return run(async () => {
        const rows = await db.select().from(resumes).where(eq(resumes.id, pid)).limit(1);
        return (rows[0] as ResumeType | undefined) ?? null;
    });
}

/** Public (cached): the current resume, or null when none is current (callers fall back). */
export async function getCurrentResume(): Promise<ResumeType | null> {
    return cachedCurrent();
}

/** is_active defaults to false. is_active: true makes it the current one (others are deactivated atomically). */
export async function createResume(input: unknown): Promise<ResumeType> {
    const values = parseOrThrow(resumeInsertSchema, input);
    const rows = await run(() =>
        db.transaction(async (tx) => {
            if (values.is_active) await tx.update(resumes).set({ is_active: false }).where(eq(resumes.is_active, true));
            return tx.insert(resumes).values(values).returning();
        }),
    );
    if (!rows[0]) throw new DatabaseError();
    invalidate(RESUMES_TAG);
    return rows[0] as ResumeType;
}

/** Edits label / file_url only. Use setCurrentResume to change which one is current. */
export async function updateResume(id: number, input: unknown): Promise<ResumeType> {
    const pid = parseOrThrow(idSchema, id);
    const patch = parseOrThrow(resumeUpdateSchema, input);
    const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(set).length === 0) throw emptyPatchError();
    const rows = await run(() => db.update(resumes).set(set).where(eq(resumes.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Resume");
    invalidate(RESUMES_TAG);
    return rows[0] as ResumeType;
}

/** Atomically makes this resume the only current one. */
export async function setCurrentResume(id: number): Promise<ResumeType> {
    const pid = parseOrThrow(idSchema, id);
    const row = await run(() =>
        db.transaction(async (tx) => {
            const exists = await tx.select({ id: resumes.id }).from(resumes).where(eq(resumes.id, pid)).limit(1);
            if (!exists[0]) return null;
            await tx.update(resumes).set({ is_active: false }).where(ne(resumes.id, pid));
            const rows = await tx.update(resumes).set({ is_active: true }).where(eq(resumes.id, pid)).returning();
            return rows[0] ?? null;
        }),
    );
    if (!row) throw new NotFoundError("Resume");
    invalidate(RESUMES_TAG);
    return row as ResumeType;
}

/**
 * Hard delete. Deleting the current resume leaves NO current resume
 * (getCurrentResume() returns null); the public site must fall back.
 */
export async function deleteResume(id: number): Promise<void> {
    const pid = parseOrThrow(idSchema, id);
    const rows = await run(() => db.delete(resumes).where(eq(resumes.id, pid)).returning({ id: resumes.id }));
    if (!rows[0]) throw new NotFoundError("Resume");
    invalidate(RESUMES_TAG);
}
