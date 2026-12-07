import { z } from "zod";
import { createSelectSchema } from "drizzle-zod";
import { certifications, projects } from "./schema";

/*
 * Dates: `date` columns in string mode, so strictly "YYYY-MM-DD" and a real
 * calendar date. id and created_at are DB-managed and excluded from writes.
 */

const text = (max: number) => z.string().trim().min(1).max(max);

const httpUrl = z
    .string()
    .trim()
    .max(2048)
    .refine((v) => {
        try {
            const p = new URL(v).protocol;
            return p === "http:" || p === "https:";
        } catch {
            return false;
        }
    }, "Must be a valid http(s) URL");

const isoDate = z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD")
    .refine((v) => {
        const d = new Date(`${v}T00:00:00Z`);
        return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    }, "Must be a real calendar date");

// Icons/images are used directly as <img src>: an absolute http(s) URL, or a
// root-relative path such as /assets/img/x.png.
const imageRef = z.union([
    httpUrl,
    z
        .string()
        .trim()
        .max(2048)
        .regex(/^\/(?!\/)\S*$/, "Must be an http(s) URL or a root-relative path"),
]);

const slug = z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase kebab-case only");

const tags = z.array(z.object({ tag: text(50) })).max(30);
const images = z.array(z.object({ url: httpUrl })).max(20);

// Select (shape of rows read from the DB)
export const projectSelectSchema = createSelectSchema(projects);
export const certificationSelectSchema = createSelectSchema(certifications);

// Base shapes carry no defaults. Insert adds defaults on top; update is the
// plain partial so omitted keys stay omitted (zod v4 .partial() would keep
// .default() and silently overwrite stored values on PATCH).
const projectBase = z.object({
    name: text(120),
    slug,
    tags,
    description: text(10000),
    images,
    preview_url: httpUrl.nullish(),
    github_url: httpUrl.nullish(),
    is_active: z.boolean(),
    developed_at: isoDate,
});

const certificationBase = z.object({
    title: text(200),
    issuer: text(200),
    url: httpUrl,
    icon: imageRef,
    image: imageRef,
    is_active: z.boolean(),
    achieved_at: isoDate,
});

// Insert
export const projectInsertSchema = projectBase.extend({
    tags: tags.default([]),
    images: images.default([]),
    is_active: z.boolean().default(true),
});

export const certificationInsertSchema = certificationBase.extend({
    is_active: z.boolean().default(true),
});

// Update (partial, no defaults; unknown keys such as id/created_at are stripped)
export const projectUpdateSchema = projectBase.partial();
export const certificationUpdateSchema = certificationBase.partial();

export type Project = z.infer<typeof projectSelectSchema>;
export type Certification = z.infer<typeof certificationSelectSchema>;
export type NewProject = z.infer<typeof projectInsertSchema>;
export type NewCertification = z.infer<typeof certificationInsertSchema>;
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>;
export type CertificationUpdate = z.infer<typeof certificationUpdateSchema>;
