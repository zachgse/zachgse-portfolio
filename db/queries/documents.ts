import "server-only";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
    db,
    certifications,
    documents,
    expertise,
    profile,
    projects,
    skills,
    work_experiences,
} from "@/db";
import type {
    CertificationType,
    ExpertiseType,
    ProfileType,
    ProjectType,
    SkillType,
    WorkExperienceType,
} from "@/utils/types";
import { retryOnTimeout, toDbError } from "./errors";

export type DocumentType = "general" | "experience" | "project" | "license";

export type DocumentSources = {
    projects: ProjectType[];
    certifications: CertificationType[];
    skills: SkillType[];
    expertise: ExpertiseType[];
    work: WorkExperienceType[];
    profile: ProfileType | null;
};

export type DocumentDraft = {
    source_type: string;
    source_id: string;
    type: DocumentType;
    text: string;
    content_hash: string;
};

type Executor = Pick<typeof db, "select">;

const SYNC_LOCK_ID = 7_301_946_225;
const UPSERT_CHUNK_SIZE = 50;

async function run<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await retryOnTimeout(fn);
    } catch (err) {
        throw toDbError(err);
    }
}

// Sequential on purpose: inside a transaction these share one connection, and the pooler hangs on pipelined queries.
async function readSources(q: Executor): Promise<DocumentSources> {
    const projectRows = await q
        .select()
        .from(projects)
        .where(eq(projects.is_active, true))
        .orderBy(desc(projects.developed_at), desc(projects.id));
    const certificationRows = await q
        .select()
        .from(certifications)
        .where(eq(certifications.is_active, true))
        .orderBy(desc(certifications.achieved_at), desc(certifications.id));
    const skillRows = await q
        .select()
        .from(skills)
        .where(eq(skills.is_active, true))
        .orderBy(asc(skills.row), asc(skills.sort_order), asc(skills.id));
    const expertiseRows = await q
        .select()
        .from(expertise)
        .where(eq(expertise.is_active, true))
        .orderBy(asc(expertise.sort_order), asc(expertise.id));
    const workRows = await q
        .select()
        .from(work_experiences)
        .where(eq(work_experiences.is_active, true))
        .orderBy(desc(work_experiences.started_at), desc(work_experiences.id));
    const profileRows = await q.select().from(profile).where(eq(profile.id, 1)).limit(1);

    return {
        projects: projectRows,
        certifications: certificationRows,
        skills: skillRows,
        expertise: expertiseRows,
        work: workRows,
        profile: profileRows[0] ?? null,
    };
}

const keyOf = (row: { source_type: string; source_id: string }): string =>
    JSON.stringify([row.source_type, row.source_id]);

export async function getDocumentSources(): Promise<DocumentSources> {
    return run(() => readSources(db));
}

export async function listDocumentHashes(): Promise<
    { source_type: string; source_id: string; content_hash: string }[]
> {
    return run(() =>
        db
            .select({
                source_type: documents.source_type,
                source_id: documents.source_id,
                content_hash: documents.content_hash,
            })
            .from(documents),
    );
}

export async function applyDocuments(
    build: (sources: DocumentSources) => DocumentDraft[],
    embeddings: ReadonlyMap<string, number[]>,
): Promise<{ upserted: number; deleted: number }> {
    return run(() =>
        db.transaction(async (tx) => {
            await tx.execute(sql`select pg_advisory_xact_lock(${SYNC_LOCK_ID})`);

            const desired = new Map(build(await readSources(tx)).map((d) => [keyOf(d), d]));
            const existing = await tx
                .select({
                    id: documents.id,
                    source_type: documents.source_type,
                    source_id: documents.source_id,
                    content_hash: documents.content_hash,
                })
                .from(documents);
            const storedHashes = new Map(existing.map((row) => [keyOf(row), row.content_hash]));

            const upserts: (DocumentDraft & { embedding: number[] })[] = [];
            for (const [key, draft] of desired) {
                if (storedHashes.get(key) === draft.content_hash) continue;
                const embedding = embeddings.get(draft.content_hash);
                if (!embedding) continue;
                upserts.push({
                    source_type: draft.source_type,
                    source_id: draft.source_id,
                    type: draft.type,
                    text: draft.text,
                    content_hash: draft.content_hash,
                    embedding,
                });
            }

            for (let i = 0; i < upserts.length; i += UPSERT_CHUNK_SIZE) {
                await tx
                    .insert(documents)
                    .values(upserts.slice(i, i + UPSERT_CHUNK_SIZE))
                    .onConflictDoUpdate({
                        target: [documents.source_type, documents.source_id],
                        set: {
                            type: sql`excluded.type`,
                            text: sql`excluded.text`,
                            embedding: sql`excluded.embedding`,
                            content_hash: sql`excluded.content_hash`,
                            updated_at: sql`now()`,
                        },
                    });
            }

            const staleIds = existing.filter((row) => !desired.has(keyOf(row))).map((row) => row.id);
            if (staleIds.length > 0) {
                await tx.delete(documents).where(inArray(documents.id, staleIds));
            }

            return { upserted: upserts.length, deleted: staleIds.length };
        }),
    );
}

export async function hasDocuments(): Promise<boolean> {
    return run(async () => {
        const rows = await db.select({ id: documents.id }).from(documents).limit(1);
        return rows.length > 0;
    });
}

export async function searchDocuments(
    type: DocumentType,
    embedding: number[],
    limit: number,
): Promise<{ text: string; score: number }[]> {
    const query = JSON.stringify(embedding);
    const distance = sql`${documents.embedding} <=> ${query}::vector`;
    return run(() =>
        db
            .select({ text: documents.text, score: sql<number>`1 - (${distance})`.mapWith(Number) })
            .from(documents)
            .where(eq(documents.type, type))
            .orderBy(distance)
            .limit(limit),
    );
}
