import type { certifications, projects } from "@/db/schema";

export type CertificationType = typeof certifications.$inferSelect;
export type ProjectType = typeof projects.$inferSelect;

export type Chat = {
    role: "user" | "model"
    message: string
}
