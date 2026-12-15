"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import clsx from "clsx"
import { CheckCircle2, Send } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FormAlert, inputClass, textareaClass } from "@/components/admin/ui"
import { zodResolver } from "@/components/admin/zodResolver"
import { sendContactMessage } from "@/app/(site)/contact-actions"
import { contactSchema, type ContactValues } from "@/utils/contact"

const empty: ContactValues = { name: "", email: "", message: "", website: "" }

/** "Message me" button that opens the contact form in a large modal (94vw below lg, 50vw on lg, 40vw on xl+). */
const ContactModal = ({ label = "Message me", className }: { label?: string; className?: string }) => {
    const [open, setOpen] = useState(false)
    const [sent, setSent] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: { errors },
    } = useForm<ContactValues>({ defaultValues: empty, resolver: zodResolver<ContactValues>(contactSchema) })

    const onOpenChange = (next: boolean) => {
        setOpen(next)
        if (next) {
            setSent(false)
            setFormError(null)
        }
    }

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        startTransition(async () => {
            const result = await sendContactMessage(values)
            if (result.ok) {
                reset(empty)
                setSent(true)
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof ContactValues, { message: messages?.[0] }),
            )
        })
    })

    return (
        <>
            <button type="button" className={clsx("btn btn-info w-fit text-white hover:opacity-80", className)} onClick={() => onOpenChange(true)}>
                <Send size={16} aria-hidden="true" />
                {label}
            </button>

            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-h-[90dvh] max-w-[94vw] grid-cols-[minmax(0,1fr)] overflow-x-hidden overflow-y-auto sm:max-w-[94vw] sm:p-8 lg:max-w-[50vw] xl:max-w-[40vw]">
                    <DialogHeader>
                        <DialogTitle className="text-xl">Send me a message</DialogTitle>
                        <DialogDescription>I read every message and will reply to the email you provide.</DialogDescription>
                    </DialogHeader>

                    {sent ? (
                        <div role="status" className="flex flex-col items-center gap-3 py-8 text-center">
                            <CheckCircle2 size={48} className="text-success" aria-hidden="true" />
                            <p className="text-lg font-semibold">Message received!</p>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                                Thanks for reaching out. I&apos;ll get back to you by email soon.
                            </p>
                            <button type="button" className="btn btn-neutral mt-2" onClick={() => onOpenChange(false)}>
                                Close
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
                            <FormAlert message={formError} />

                            <div className="grid gap-5 sm:grid-cols-2">
                                <Field id="contact-name" label="Name" error={errors.name}>
                                    <input id="contact-name" type="text" autoComplete="name" maxLength={100} className={inputClass} disabled={pending} {...register("name")} />
                                </Field>
                                <Field id="contact-email" label="Email" error={errors.email}>
                                    <input id="contact-email" type="email" autoComplete="email" maxLength={200} className={inputClass} disabled={pending} {...register("email")} />
                                </Field>
                            </div>

                            <Field id="contact-message" label="Message" error={errors.message}>
                                <textarea id="contact-message" rows={7} maxLength={2000} className={textareaClass} disabled={pending} {...register("message")} />
                            </Field>

                            {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
                            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                                <label htmlFor="contact-website">Website</label>
                                <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <button type="submit" className="btn btn-neutral" disabled={pending}>
                                    {pending && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                                    {pending ? "Sending" : "Send message"}
                                </button>
                                <button type="button" className="btn btn-ghost" onClick={() => onOpenChange(false)} disabled={pending}>
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </>
    )
}

export default ContactModal
