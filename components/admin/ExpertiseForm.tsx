"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { expertiseInsertSchema } from "@/db/validation"
import { saveExpertise } from "@/app/admin/(dashboard)/expertise/actions"
import { Field, FormAlert, inputClass, textareaClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type ExpertiseFormValues = {
    title: string
    description: string
    sort_order: number
    is_active: boolean
}

const empty: ExpertiseFormValues = { title: "", description: "", sort_order: 0, is_active: true }

type ExpertiseFormProps = {
    id?: number | null
    initial?: ExpertiseFormValues
    onSuccess: () => void
    onCancel: () => void
}

const ExpertiseForm = ({ id = null, initial, onSuccess, onCancel }: ExpertiseFormProps) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors },
    } = useForm<ExpertiseFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<ExpertiseFormValues>(expertiseInsertSchema),
    })

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        startTransition(async () => {
            const result = await saveExpertise(id, values)
            if (result.ok) {
                onSuccess()
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof ExpertiseFormValues, { message: messages[0] }),
            )
        })
    })

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <FormAlert message={formError} />

            <Field id="title" label="Title" error={errors.title}>
                <input id="title" type="text" maxLength={200} className={inputClass} disabled={pending} {...register("title")} />
            </Field>
            <Field id="description" label="Description" error={errors.description}>
                <textarea id="description" rows={6} maxLength={10000} className={textareaClass} disabled={pending} {...register("description")} />
            </Field>
            <Field id="sort_order" label="Sort order" error={errors.sort_order} hint="Lower numbers come first">
                <input id="sort_order" type="number" step={1} className={inputClass} disabled={pending} {...register("sort_order", { valueAsNumber: true })} />
            </Field>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                <input type="checkbox" className="checkbox border-2 border-gray-500 text-white checked:border-sky-500 checked:bg-sky-500 dark:border-gray-400" disabled={pending} {...register("is_active")} />
                Active (visible on the public site)
            </label>

            <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn btn-neutral" disabled={pending}>
                    {pending && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                    {pending ? "Saving" : "Save"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={pending}>
                    Cancel
                </button>
            </div>
        </form>
    )
}

export default ExpertiseForm
