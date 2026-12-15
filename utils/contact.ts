import { z } from "zod";

/** Contact form schema, shared by the client form and the server action. `website` is a honeypot: humans leave it empty. */
export const contactSchema = z.object({
    name: z.string().trim().min(1, "Please enter your name").max(100, "Name is too long"),
    email: z.email("Please enter a valid email").max(200, "Email is too long"),
    message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000, "Message is too long (2000 max)"),
    website: z.string().max(200).optional().default(""),
});

export type ContactValues = z.input<typeof contactSchema>;

export type ContactResult =
    | { ok: true }
    | { ok: false; fieldErrors?: Partial<Record<"name" | "email" | "message", string[]>>; formError?: string };
