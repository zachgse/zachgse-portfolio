import { z } from "zod";
import { createSelectSchema } from "drizzle-zod";
import { certifications, expertise, profile, projects, resumes, skills, work_experiences } from "./schema";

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

// ---- resumes, skills, expertise, profile, work experiences ----

// File reference (e.g. a PDF): http(s) URL, or a root-relative path. Spaces are
// allowed in root-relative paths (they work in href); %20-encoded is fine too.
const fileRef = z.union([
    httpUrl,
    z
        .string()
        .trim()
        .max(2048)
        .regex(/^\/(?!\/)[^\r\n\t]*$/, "Must be an http(s) URL or a root-relative path"),
]);

const email = z.string().trim().max(254).pipe(z.email());

const sortOrder = z.number().int().min(-1000000).max(1000000);

export const resumeSelectSchema = createSelectSchema(resumes);
export const skillSelectSchema = createSelectSchema(skills);
export const expertiseSelectSchema = createSelectSchema(expertise);
export const profileSelectSchema = createSelectSchema(profile);
export const workExperienceSelectSchema = createSelectSchema(work_experiences);

const resumeBase = z.object({
    label: text(200),
    file_url: fileRef,
    is_active: z.boolean(),
});

const skillBase = z.object({
    name: text(100),
    icon: imageRef,
    row: z.union([z.literal(1), z.literal(2)]),
    sort_order: sortOrder,
    is_active: z.boolean(),
});

const expertiseBase = z.object({
    title: text(200),
    description: text(10000),
    sort_order: sortOrder,
    is_active: z.boolean(),
});

const profileBase = z.object({
    name: text(120),
    photo: imageRef,
    email,
    bio: text(10000),
});

const workBase = z.object({
    role: text(200),
    company: text(200),
    logo: imageRef,
    started_at: isoDate,
    ended_at: isoDate.nullish(),
    is_active: z.boolean(),
});

const endAfterStart = (v: { started_at?: string; ended_at?: string | null }) =>
    !v.started_at || !v.ended_at || v.ended_at >= v.started_at;
const endAfterStartIssue = { message: "End date must be on or after the start date", path: ["ended_at"] };

// Insert
export const resumeInsertSchema = resumeBase.extend({ is_active: z.boolean().default(false) });
export const skillInsertSchema = skillBase.extend({
    sort_order: sortOrder.default(0),
    is_active: z.boolean().default(true),
});
export const expertiseInsertSchema = expertiseBase.extend({
    sort_order: sortOrder.default(0),
    is_active: z.boolean().default(true),
});
// Singleton: the full shape is always required (upsert).
export const profileInsertSchema = profileBase;
export const workExperienceInsertSchema = workBase
    .extend({ is_active: z.boolean().default(true) })
    .refine(endAfterStart, endAfterStartIssue);

// Update (partial, no defaults). Work: the date-order check only runs when both
// dates are in the patch; updateWorkExperience also checks against the stored row.
// is_active is not updatable here: use setCurrentResume so "one current" holds.
export const resumeUpdateSchema = resumeBase.omit({ is_active: true }).partial();
export const skillUpdateSchema = skillBase.partial();
export const expertiseUpdateSchema = expertiseBase.partial();
export const profileUpdateSchema = profileBase.partial();
export const workExperienceUpdateSchema = workBase.partial().refine(endAfterStart, endAfterStartIssue);

export type Resume = z.infer<typeof resumeSelectSchema>;
export type Skill = z.infer<typeof skillSelectSchema>;
export type Expertise = z.infer<typeof expertiseSelectSchema>;
export type Profile = z.infer<typeof profileSelectSchema>;
export type WorkExperience = z.infer<typeof workExperienceSelectSchema>;
export type NewResume = z.infer<typeof resumeInsertSchema>;
export type NewSkill = z.infer<typeof skillInsertSchema>;
export type NewExpertise = z.infer<typeof expertiseInsertSchema>;
export type NewProfile = z.infer<typeof profileInsertSchema>;
export type NewWorkExperience = z.infer<typeof workExperienceInsertSchema>;
export type ResumeUpdate = z.infer<typeof resumeUpdateSchema>;
export type SkillUpdate = z.infer<typeof skillUpdateSchema>;
export type ExpertiseUpdate = z.infer<typeof expertiseUpdateSchema>;
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type WorkExperienceUpdate = z.infer<typeof workExperienceUpdateSchema>;
