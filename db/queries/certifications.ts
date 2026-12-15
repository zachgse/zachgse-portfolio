import "server-only";
import { unstable_cache } from "next/cache";
import { count, desc, eq } from "drizzle-orm";
import { db, certifications } from "@/db";
import { certificationInsertSchema, certificationUpdateSchema } from "@/db/validation";
import type { CertificationType } from "@/utils/types";
import {
    DatabaseError,
    activeSchema,
    emptyPatchError,
    NotFoundError,
    CERTIFICATIONS_TAG,
    PUBLIC_REVALIDATE_SECONDS,
    idSchema,
    invalidate,
    listOptionsSchema,
    parseOrThrow,
    retryOnTimeout,
    toDbError,
    type ListOptions,
} from "./errors";



async function run<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await retryOnTimeout(fn);
    } catch (err) {
        throw toDbError(err);
    }
}

// ---- uncached readers (used directly for admin, and wrapped for public) ----

async function queryList(includeInactive: boolean, limit?: number, offset?: number): Promise<CertificationType[]> {
    return run(async () => {
        const q = db
            .select()
            .from(certifications)
            .where(includeInactive ? undefined : eq(certifications.is_active, true))
            .orderBy(desc(certifications.achieved_at), desc(certifications.id))
            .$dynamic();
        if (limit !== undefined) q.limit(limit);
        if (offset !== undefined) {
            // Postgres allows OFFSET without LIMIT, drizzle needs a limit call first
            if (limit === undefined) q.limit(Number.MAX_SAFE_INTEGER);
            q.offset(offset);
        }
        return (await q) as CertificationType[];
    });
}

async function queryCount(includeInactive: boolean): Promise<number> {
    return run(async () => {
        const rows = await db
            .select({ value: count() })
            .from(certifications)
            .where(includeInactive ? undefined : eq(certifications.is_active, true));
        return Number(rows[0]?.value ?? 0);
    });
}

// ---- cached public variants (tagged; invalidated by every write) ----

const cacheOpts = { tags: [CERTIFICATIONS_TAG], revalidate: PUBLIC_REVALIDATE_SECONDS };
const cachedList = unstable_cache(
    (limit: number | null, offset: number | null) => queryList(false, limit ?? undefined, offset ?? undefined),
    ["certifications:list"],
    cacheOpts,
);
const cachedCount = unstable_cache(() => queryCount(false), ["certifications:count"], cacheOpts);

// ---- public API ----

/** Ordered by achieved_at desc, id desc. Public calls (default) are cached. */
export async function listCertifications(options: ListOptions = {}): Promise<CertificationType[]> {
    const o = parseOrThrow(listOptionsSchema, options);
    if (o.includeInactive) return queryList(true, o.limit, o.offset);
    return cachedList(o.limit ?? null, o.offset ?? null);
}

/** Admin use: includes inactive rows, never cached. */
export async function getCertificationById(id: number): Promise<CertificationType | null> {
    const pid = parseOrThrow(idSchema, id);
    return run(async () => {
        const rows = await db.select().from(certifications).where(eq(certifications.id, pid)).limit(1);
        return (rows[0] as CertificationType | undefined) ?? null;
    });
}

export async function countCertifications(options: { includeInactive?: boolean } = {}): Promise<number> {
    if (options.includeInactive) return queryCount(true);
    return cachedCount();
}

export async function createCertification(input: unknown): Promise<CertificationType> {
    const values = parseOrThrow(certificationInsertSchema, input);
    const rows = await run(() => db.insert(certifications).values(values).returning());
    if (!rows[0]) throw new DatabaseError();
    invalidate(CERTIFICATIONS_TAG);
    return rows[0] as CertificationType;
}

export async function updateCertification(id: number, input: unknown): Promise<CertificationType> {
    const pid = parseOrThrow(idSchema, id);
    const patch = parseOrThrow(certificationUpdateSchema, input);
    // Only fields actually present in the patch
    const set = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    if (Object.keys(set).length === 0) {
        throw emptyPatchError();
    }
    const rows = await run(() => db.update(certifications).set(set).where(eq(certifications.id, pid)).returning());
    if (!rows[0]) throw new NotFoundError("Certification");
    invalidate(CERTIFICATIONS_TAG);
    return rows[0] as CertificationType;
}

export async function setCertificationActive(id: number, active: boolean): Promise<CertificationType> {
    const pid = parseOrThrow(idSchema, id);
    const is_active = parseOrThrow(activeSchema, active);
    const rows = await run(() =>
        db.update(certifications).set({ is_active }).where(eq(certifications.id, pid)).returning(),
    );
    if (!rows[0]) throw new NotFoundError("Certification");
    invalidate(CERTIFICATIONS_TAG);
    return rows[0] as CertificationType;
}
