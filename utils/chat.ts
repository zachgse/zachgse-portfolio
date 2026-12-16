import "server-only";
import { searchDocuments, type DocumentType } from "@/db/queries/documents";

type ScoredChunk = { text: string; score: number };

const DIMENSIONS = 3072;
const SEARCH_LIMIT = 30;
const SEARCH_TIMEOUT_MS = 8_000;

function route(input: string): DocumentType {
    const query = input.toLowerCase();

    if (query.includes("project")) {
        return "project"
    }

    if (query.includes("skill") || query.includes("tech stack") || query.includes("technologies") ||
        query.includes("work") || query.includes("experience")){
        return "experience"
    }

    if (query.includes("license") || query.includes("certif") || query.includes("training")) {
        return "license"
    }

    return "general";
}

async function searchTable(type: DocumentType, embedding: number[]): Promise<ScoredChunk[]> {
    const rows = await searchDocuments(type, embedding, SEARCH_LIMIT);
    if (rows.length > 0 || type === "general") return rows;
    return searchDocuments("general", embedding, SEARCH_LIMIT);
}

async function retrieve(type: DocumentType, embedding: number[]): Promise<ScoredChunk[]> {
    if (embedding.length !== DIMENSIONS) {
        throw new Error(`Expected a ${DIMENSIONS}-dimension query embedding, got ${embedding.length}`);
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stalled = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Document search gave no answer after ${SEARCH_TIMEOUT_MS} ms`)), SEARCH_TIMEOUT_MS);
    });
    try {
        return await Promise.race([searchTable(type, embedding), stalled]);
    } finally {
        clearTimeout(timer);
    }
}

export async function generateAugmentedRetrieval(userInput: string, userEmbedding: number[]): Promise<string> {
    const chunks = await retrieve(route(userInput), userEmbedding);
    const retrievedContext = chunks
        .map((chunk, index) => `[${index+1}] Score: ${chunk.score.toFixed(4)}\n${chunk.text}`)
        .join("\n");

    return `
User Question:
${userInput}


Retrieved Context:
${retrievedContext}
    `;
}
