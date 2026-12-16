import { defineConfig } from "drizzle-kit";

// drizzle-kit does not load .env on its own.
try {
    process.loadEnvFile(".env");
} catch {
    // .env missing: rely on the real environment
}

export default defineConfig({
    dialect: "postgresql",
    schema: "./db/schema.ts",
    out: "./db/migrations",
    dbCredentials: {
        // Prefer a session-pooler/direct URL: the transaction pooler (6543)
        // can hang on drizzle-kit introspection.
        url: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || "",
    },
    // Never introspect or diff Supabase's internal schemas/tables.
    schemaFilter: ["public"],
    tablesFilter: ["projects", "certifications", "documents"],
});
