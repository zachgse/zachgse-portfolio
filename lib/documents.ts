import "server-only";
import { createHash } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import {
    applyDocuments,
    getDocumentSources,
    listDocumentHashes,
    type DocumentDraft,
    type DocumentSources,
    type DocumentType,
} from "@/db/queries/documents";
import { siteName, socialLinks } from "@/utils/site";

export type SyncResult = { upserted: number; deleted: number; failed: number; total: number };

const DIMENSIONS = 3072;
const CONCURRENCY = 3;
const MAX_ATTEMPTS = 3;
const BACKOFF_MS = 500;

const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
];

// Parsed from the date string directly: `new Date` would make the text depend on the server timezone.
const monthYear = (date: string): string => {
    const match = /^(\d{4})-(\d{2})/.exec(date);
    const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
    return match && month ? `${month} ${match[1]}` : date;
};

const hashOf = (type: DocumentType, text: string): string =>
    createHash("sha256")
        .update([process.env.GOOGLE_EMBEDDING_MODEL ?? "", DIMENSIONS, type, text].join("\n"))
        .digest("hex");

const draft = (source_type: string, source_id: string, type: DocumentType, lines: string[]): DocumentDraft => {
    const text = lines.join("\n");
    return { source_type, source_id, type, text, content_hash: hashOf(type, text) };
};

export function buildDocuments(sources: DocumentSources): DocumentDraft[] {
    const docs: DocumentDraft[] = [];

    for (const project of sources.projects) {
        const tags = project.tags.map((t) => t.tag).filter(Boolean);
        docs.push(draft("project", String(project.id), "project", [
            `Project by ${siteName}: ${project.name}`,
            `Developed: ${monthYear(project.developed_at)}`,
            `Description: ${project.description}`,
            ...(tags.length > 0 ? [`Tags: ${tags.join(", ")}`] : []),
            ...(project.preview_url ? [`Live URL: ${project.preview_url}`] : []),
            ...(project.github_url ? [`GitHub URL: ${project.github_url}`] : []),
        ]));
    }
    if (sources.projects.length > 0) {
        docs.push(draft("project_overview", "all", "project", [
            `${siteName} has ${sources.projects.length} project(s) in the portfolio. From newest to oldest:`,
            ...sources.projects.map((p) => `- ${p.name}`),
        ]));
    }

    for (const certification of sources.certifications) {
        docs.push(draft("certification", String(certification.id), "license", [
            `Certification earned by ${siteName}: ${certification.title}`,
            `Issuer: ${certification.issuer}`,
            `Date: ${monthYear(certification.achieved_at)}`,
            ...(certification.url ? [`URL: ${certification.url}`] : []),
        ]));
    }
    if (sources.certifications.length > 0) {
        docs.push(draft("certification_overview", "all", "license", [
            `${siteName} has ${sources.certifications.length} certification(s):`,
            ...sources.certifications.map((c) => `- ${c.title} (${c.issuer})`),
        ]));
    }

    for (const work of sources.work) {
        docs.push(draft("work", String(work.id), "experience", [
            `Work experience of ${siteName}`,
            `Role: ${work.role}`,
            `Company: ${work.company}`,
            `Start: ${monthYear(work.started_at)}`,
            `End: ${work.ended_at ? monthYear(work.ended_at) : "Present"}`,
        ]));
    }

    for (const item of sources.expertise) {
        docs.push(draft("expertise", String(item.id), "experience", [
            `Area of expertise of ${siteName}: ${item.title}`,
            item.description,
        ]));
    }

    if (sources.skills.length > 0) {
        docs.push(draft("skills", "all", "experience", [
            `Skills, tech stack and technologies used by ${siteName}: ${sources.skills.map((s) => s.name).join(", ")}`,
        ]));
    }

    if (sources.profile) {
        docs.push(draft("profile", "bio", "general", [`About ${siteName}:`, sources.profile.bio]));
    }

    docs.push(draft("contact", "all", "general", [
        `How to contact ${siteName}:`,
        ...(sources.profile?.email ? [`Email: ${sources.profile.email}`] : []),
        `LinkedIn: ${socialLinks.linkedin}`,
        `GitHub: ${socialLinks.github}`,
        `${siteName} accepts commissions and freelance work, and is open to job opportunities.`,
    ]));

    docs.push(draft("education", "all", "general", [
        `Education of ${siteName}:`,
        "Bachelor of Science in Information Systems, De La Salle - College of Saint Benilde, Aug 2018 - Oct 2022",
    ]));

    return docs;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function embed(ai: GoogleGenAI, model: string, text: string): Promise<number[]> {
    for (let attempt = 1; ; attempt++) {
        try {
            const response = await ai.models.embedContent({ model, contents: text });
            const values = response.embeddings?.[0]?.values ?? [];
            if (values.length !== DIMENSIONS) {
                throw new Error(`Expected ${DIMENSIONS} dimensions from ${model}, got ${values.length}`);
            }
            return values;
        } catch (err) {
            if (attempt >= MAX_ATTEMPTS) throw err;
            await sleep(BACKOFF_MS * 2 ** (attempt - 1));
        }
    }
}

async function runSync(): Promise<SyncResult> {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    const model = process.env.GOOGLE_EMBEDDING_MODEL;
    if (!apiKey || !model) {
        throw new Error("Document sync needs GOOGLE_GEMINI_API_KEY and GOOGLE_EMBEDDING_MODEL to be set");
    }

    const [sources, stored] = [await getDocumentSources(), await listDocumentHashes()];
    const drafts = buildDocuments(sources);
    const keyOf = (row: { source_type: string; source_id: string }) => JSON.stringify([row.source_type, row.source_id]);
    const storedHashes = new Map(stored.map((row) => [keyOf(row), row.content_hash]));
    const pending = drafts.filter((d) => storedHashes.get(keyOf(d)) !== d.content_hash);

    const embeddings = new Map<string, number[]>();
    let failed = 0;
    if (pending.length > 0) {
        const ai = new GoogleGenAI({ apiKey });
        const queue = pending.values();
        const worker = async () => {
            for (const doc of queue) {
                try {
                    embeddings.set(doc.content_hash, await embed(ai, model, doc.text));
                } catch (err) {
                    failed++;
                    console.error(`[documents] embedding failed for ${doc.source_type}:${doc.source_id}:`, err);
                }
            }
        };
        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, worker));
    }

    // The first fill is all or nothing, so the chatbot never answers from a half-filled table.
    if (stored.length === 0 && failed > 0) return { upserted: 0, deleted: 0, failed, total: drafts.length };

    const { upserted, deleted } = await applyDocuments(buildDocuments, embeddings);
    return { upserted, deleted, failed, total: drafts.length };
}

let current: Promise<SyncResult> | null = null;
let next: Promise<SyncResult> | null = null;

function start(): Promise<SyncResult> {
    const run: Promise<SyncResult> = runSync().finally(() => {
        if (current === run) current = null;
    });
    current = run;
    return run;
}

export function syncDocuments(): Promise<SyncResult> {
    if (next) return next;
    if (!current) return start();
    const ignore = () => {};
    next = current.then(ignore, ignore).then(() => {
        next = null;
        return start();
    });
    return next;
}
