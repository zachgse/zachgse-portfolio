import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
    throw new Error("DATABASE_URL is not set. Add it to .env (see .env.example).");
}

// Reuse the connection across hot reloads in dev.
const globalForDb = globalThis as unknown as { __pgClient?: ReturnType<typeof postgres> };

const client =
    globalForDb.__pgClient ??
    // prepare: false because Supabase's transaction pooler has no prepared statements
    // max_pipeline: 1 because that pooler never answers queries pipelined on one connection (they hang)
    postgres(url, { prepare: false, max_pipeline: 1 });

if (process.env.NODE_ENV !== "production") globalForDb.__pgClient = client;

export const db = drizzle(client, { schema });
export { schema };
export * from "./schema";
