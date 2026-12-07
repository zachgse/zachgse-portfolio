import { sql } from "drizzle-orm";
import {
    bigint,
    boolean,
    date,
    json,
    pgTable,
    text,
    timestamp,
    varchar,
} from "drizzle-orm/pg-core";

/*
 * Mirrors the live Supabase `public` tables.
 * RLS is enabled out-of-band (see db/migrations/manual); it is intentionally
 * not declared here so drizzle-kit does not fight Supabase-managed policies.
 */

export type ProjectTag = { tag: string };
export type ProjectImage = { url: string };

export const projects = pgTable("projects", {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    name: varchar("name").notNull(),
    tags: json("tags").$type<ProjectTag[]>().notNull().default(sql`'[]'::json`),
    description: text("description").notNull(),
    images: json("images").$type<ProjectImage[]>().notNull().default(sql`'[]'::json`),
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    is_active: boolean("is_active").notNull().default(true),
    slug: varchar("slug").notNull().unique(),
    developed_at: date("developed_at", { mode: "string" }).notNull(),
    preview_url: varchar("preview_url"),
    github_url: varchar("github_url"),
});

export const certifications = pgTable("certifications", {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    title: varchar("title").notNull(),
    issuer: varchar("issuer").notNull(),
    url: text("url").notNull(),
    icon: text("icon").notNull(),
    image: text("image").notNull(),
    is_active: boolean("is_active").notNull().default(true),
    achieved_at: date("achieved_at", { mode: "string" }).notNull(),
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
});
