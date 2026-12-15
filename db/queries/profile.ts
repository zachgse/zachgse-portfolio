import "server-only";
import { unstable_cache } from "next/cache";
import { eq } from "drizzle-orm";
import { db, profile } from "@/db";
import { profileInsertSchema } from "@/db/validation";
import type { ProfileType } from "@/utils/types";
import {
    DatabaseError,
    PROFILE_TAG,
    PUBLIC_REVALIDATE_SECONDS,
    invalidate,
    parseOrThrow,
    retryOnTimeout,
    toDbError,
} from "./errors";

const PROFILE_ID = 1;

async function run<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await retryOnTimeout(fn);
    } catch (err) {
        throw toDbError(err);
    }
}

async function queryProfile(): Promise<ProfileType | null> {
    return run(async () => {
        const rows = await db.select().from(profile).where(eq(profile.id, PROFILE_ID)).limit(1);
        return (rows[0] as ProfileType | undefined) ?? null;
    });
}

const cachedProfile = unstable_cache(queryProfile, ["profile:get"], {
    tags: [PROFILE_TAG],
    revalidate: PUBLIC_REVALIDATE_SECONDS,
});

/** The singleton profile, or null if never saved. Cached; admin forms may also use it (writes invalidate). */
export async function getProfile(): Promise<ProfileType | null> {
    return cachedProfile();
}

/** Validates the full shape (name, photo, email, bio), then inserts or updates the single row (id = 1). */
export async function upsertProfile(input: unknown): Promise<ProfileType> {
    const values = parseOrThrow(profileInsertSchema, input);
    const rows = await run(() =>
        db
            .insert(profile)
            .values({ ...values, id: PROFILE_ID })
            .onConflictDoUpdate({ target: profile.id, set: { ...values, updated_at: new Date().toISOString() } })
            .returning(),
    );
    if (!rows[0]) throw new DatabaseError();
    invalidate(PROFILE_TAG);
    return rows[0] as ProfileType;
}
