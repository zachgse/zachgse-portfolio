import { sql } from "drizzle-orm";
import {
    bigint,
    boolean,
    check,
    date,
    integer,
    json,
    pgTable,
    smallint,
    text,
    timestamp,
    uniqueIndex,
    varchar,
    vector,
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

// Versioned resume PDFs. is_active = "current"; the partial unique index allows
// at most one current row.
export const resumes = pgTable(
    "resumes",
    {
        id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
        label: varchar("label").notNull(),
        file_url: text("file_url").notNull(),
        is_active: boolean("is_active").notNull().default(false),
        created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    },
    (t) => [uniqueIndex("resumes_single_current_idx").on(t.is_active).where(sql`${t.is_active}`)],
);

// Home page marquee icons. `row` is which marquee row (1 or 2).
export const skills = pgTable(
    "skills",
    {
        id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
        name: varchar("name").notNull(),
        icon: text("icon").notNull(),
        row: smallint("row").notNull(),
        sort_order: integer("sort_order").notNull().default(0),
        is_active: boolean("is_active").notNull().default(true),
        created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    },
    (t) => [check("skills_row_check", sql`${t.row} in (1, 2)`)],
);

// Home page expertise accordion.
export const expertise = pgTable("expertise", {
    id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
    title: varchar("title").notNull(),
    description: text("description").notNull(),
    sort_order: integer("sort_order").notNull().default(0),
    is_active: boolean("is_active").notNull().default(true),
    created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
});

// Singleton About profile: the CHECK pins the only allowed id to 1.
export const profile = pgTable(
    "profile",
    {
        id: integer("id").primaryKey().default(1),
        name: varchar("name").notNull(),
        photo: text("photo").notNull(),
        email: varchar("email").notNull(),
        bio: text("bio").notNull(),
        created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
        updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    },
    (t) => [check("profile_singleton_check", sql`${t.id} = 1`)],
);

// About page work experience. ended_at null = Present.
export const work_experiences = pgTable(
    "work_experiences",
    {
        id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
        role: varchar("role").notNull(),
        company: varchar("company").notNull(),
        logo: text("logo").notNull(),
        started_at: date("started_at", { mode: "string" }).notNull(),
        ended_at: date("ended_at", { mode: "string" }),
        is_active: boolean("is_active").notNull().default(true),
        created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    },
    (t) => [check("work_experiences_dates_check", sql`${t.ended_at} is null or ${t.ended_at} >= ${t.started_at}`)],
);

export const documents = pgTable(
    "documents",
    {
        id: bigint("id", { mode: "number" }).primaryKey().generatedByDefaultAsIdentity(),
        type: varchar("type").notNull(),
        text: text("text").notNull(),
        embedding: vector("embedding", { dimensions: 3072 }).notNull(),
        source_type: varchar("source_type").notNull(),
        source_id: varchar("source_id").notNull(),
        content_hash: text("content_hash").notNull(),
        created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
        updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
    },
    (t) => [uniqueIndex("documents_source_idx").on(t.source_type, t.source_id)],
);