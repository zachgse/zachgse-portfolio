import type { certifications, expertise, profile, projects, resumes, skills, work_experiences } from "@/db/schema";

export type CertificationType = typeof certifications.$inferSelect;
export type ProjectType = typeof projects.$inferSelect;
export type ResumeType = typeof resumes.$inferSelect;
export type SkillType = typeof skills.$inferSelect;
export type ExpertiseType = typeof expertise.$inferSelect;
export type ProfileType = typeof profile.$inferSelect;
export type WorkExperienceType = typeof work_experiences.$inferSelect;

export type Chat = {
    role: "user" | "model"
    message: string
}
