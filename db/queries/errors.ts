import "server-only";
import { z } from "zod";
import { revalidateTag } from "next/cache";
import { after } from "next/server";

/*
 * Typed errors thrown by the data access layer. Suggested HTTP mapping:
 *   ValidationError -> 400 (body: fieldErrors / formErrors)
 *   NotFoundError   -> 404
 *   ConflictError   -> 409
 *   DatabaseError   -> 500 (generic message, details are logged server-side)
 */

export class ValidationError extends Error {
    readonly fieldErrors: Record<string, string[]>;
    readonly formErrors: string[];
    readonly issues: z.core.$ZodIssue[];

    constructor(error: z.ZodError, message = "Validation failed") {
        super(message);
        this.name = "ValidationError";
        const flat = z.flattenError(error);
        this.fieldErrors = flat.fieldErrors as Record<string, string[]>;
        this.formErrors = flat.formErrors;
        this.issues = error.issues;
    }
}

export class NotFoundError extends Error {
    constructor(entity: string) {
        super(`${entity} not found`);
        this.name = "NotFoundError";
    }
}

export class ConflictError extends Error {
    readonly field?: string;

    constructor(message: string, field?: string) {
        super(message);
        this.name = "ConflictError";
        this.field = field;
    }
}

export class DatabaseError extends Error {
    constructor(message = "Database error") {
        super(message);
        this.name = "DatabaseError";
    }
}

/** Parse with a Zod schema or throw ValidationError. */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
    const result = schema.safeParse(input);
    if (!result.success) throw new ValidationError(result.error);
    return result.data;
}

type PgErrorShape = { code?: string; constraint_name?: string; constraint?: string };

function findPgError(err: unknown): PgErrorShape | null {
    // Drizzle wraps driver errors in `cause`; walk a few levels.
    let cur: unknown = err;
    for (let i = 0; i < 4 && cur && typeof cur === "object"; i++) {
        if (typeof (cur as PgErrorShape).code === "string") return cur as PgErrorShape;
        cur = (cur as { cause?: unknown }).cause;
    }
    return null;
}

/**
 * Runs a DB call and retries it when it fails with a statement timeout (Postgres code 57014).
 * The first query on a fresh pooled connection is sometimes cancelled, or simply hangs, when the
 * Supabase pooler is cold. A cancelled statement is rolled back, so a retry is safe.
 * During `next build` (reads only, no writes) an attempt that takes over 6 s is abandoned and
 * retried too, so one hung query cannot push a page past the 60 s prerender limit.
 */
const IS_BUILD = process.env.NEXT_PHASE === "phase-production-build";

export async function retryOnTimeout<T>(fn: () => Promise<T>, attempts = 8): Promise<T> {
    for (let i = 1; ; i++) {
        try {
            if (!IS_BUILD) return await fn();
            let timer: ReturnType<typeof setTimeout> | undefined;
            const stalled = new Promise<never>((_, reject) => {
                timer = setTimeout(() => reject(Object.assign(new Error("query stalled"), { code: "57014" })), 6_000);
            });
            try {
                return await Promise.race([fn(), stalled]);
            } finally {
                clearTimeout(timer);
            }
        } catch (err) {
            if (i >= attempts || findPgError(err)?.code !== "57014") throw err;
            await new Promise((resolve) => setTimeout(resolve, 250));
        }
    }
}

/**
 * Normalise any error thrown while talking to the DB. Our own typed errors pass
 * through, a unique violation on `conflicts[constraint]` becomes ConflictError,
 * everything else is logged and replaced by a generic DatabaseError.
 */
export function toDbError(
    err: unknown,
    conflicts: Record<string, { message: string; field: string }> = {},
): Error {
    if (
        err instanceof ValidationError ||
        err instanceof NotFoundError ||
        err instanceof ConflictError ||
        err instanceof DatabaseError
    ) {
        return err;
    }
    const pg = findPgError(err);
    if (pg?.code === "23505") {
        const name = pg.constraint_name ?? pg.constraint ?? "";
        const hit = conflicts[name];
        if (hit) return new ConflictError(hit.message, hit.field);
    }
    console.error("[db] query failed:", err);
    return new DatabaseError();
}

// Shared input schemas
export const idSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const listOptionsSchema = z.object({
    includeInactive: z.boolean().default(false),
    limit: z.number().int().min(1).max(100).optional(),
    offset: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
});
export type ListOptions = { includeInactive?: boolean; limit?: number; offset?: number };

/*
 * Cache tags for the public read functions. unstable_cache is used because
 * `cacheComponents` is not enabled in next.config.ts.
 */
export const PROJECTS_TAG = "projects";
export const CERTIFICATIONS_TAG = "certifications";
export const RESUMES_TAG = "resumes";
export const SKILLS_TAG = "skills";
export const EXPERTISE_TAG = "expertise";
export const PROFILE_TAG = "profile";
export const WORK_TAG = "work_experiences";
/** Safety-net TTL (seconds) for cached public reads; writes invalidate by tag. */
export const PUBLIC_REVALIDATE_SECONDS = 3600;

/**
 * Expire a tag immediately after a write. A failure here (e.g. outside a Next
 * request scope) must never turn a successful write into an error.
 */
export function invalidate(tag: string): void {
    try {
        revalidateTag(tag, { expire: 0 });
    } catch (err) {
        console.error(`[cache] revalidateTag(${tag}) failed:`, err);
    }
    if (DOCUMENT_SOURCE_TAGS.has(tag)) scheduleDocumentSync();
}

const DOCUMENT_SOURCE_TAGS: ReadonlySet<string> = new Set([
    PROJECTS_TAG,
    CERTIFICATIONS_TAG,
    SKILLS_TAG,
    EXPERTISE_TAG,
    PROFILE_TAG,
    WORK_TAG,
]);

function scheduleDocumentSync(): void {
    try {
        after(async () => {
            try {
                const { syncDocuments } = await import("@/lib/documents");
                await syncDocuments();
            } catch (err) {
                console.error("[documents] sync failed:", err);
            }
        });
    } catch (err) {
        console.error("[documents] could not schedule sync:", err);
    }
}

export const activeSchema = z.boolean();

/** ValidationError for an update with no fields. */
export function emptyPatchError(): ValidationError {
    return new ValidationError(
        new z.ZodError([
            { code: "custom", message: "Update must change at least one field", path: [], input: undefined },
        ]),
        "Update must change at least one field",
    );
}
