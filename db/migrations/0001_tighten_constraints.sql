-- Tighten constraints. Safe for current data: verified 0 NULLs in every column
-- made NOT NULL and 0 duplicate slugs. Only SET NOT NULL / SET DEFAULT / ADD
-- CONSTRAINT UNIQUE; no drops, no type changes.
-- Rollback:
--   ALTER TABLE "projects" DROP CONSTRAINT "projects_slug_unique";
--   ALTER TABLE "projects" ALTER COLUMN "tags" DROP DEFAULT;
--   ALTER TABLE "projects" ALTER COLUMN "images" DROP DEFAULT;
--   ALTER TABLE "projects" ALTER COLUMN "name","description","tags","images",
--     "is_active","slug","developed_at" DROP NOT NULL;  (one statement per column)
--   ALTER TABLE "certifications" ALTER COLUMN "title","issuer","url","icon",
--     "image","is_active","achieved_at" DROP NOT NULL;  (one statement per column)
ALTER TABLE "certifications" ALTER COLUMN "title" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certifications" ALTER COLUMN "issuer" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certifications" ALTER COLUMN "url" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certifications" ALTER COLUMN "icon" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certifications" ALTER COLUMN "image" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certifications" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "certifications" ALTER COLUMN "achieved_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "tags" SET DEFAULT '[]'::json;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "tags" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "description" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "images" SET DEFAULT '[]'::json;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "images" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "is_active" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ALTER COLUMN "developed_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_slug_unique" UNIQUE("slug");
