"use client"

import { useState, useTransition } from "react"
import { useForm, useWatch } from "react-hook-form"
import { resumeInsertSchema } from "@/db/validation"
import { saveResume } from "@/app/admin/(dashboard)/resume/actions"
import PdfUploader from "./PdfUploader"
import { Field, FormAlert, inputClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type ResumeFormValues = {
    label: string
    file_url: string
    is_active: boolean
}

const empty: ResumeFormValues = { label: "", file_url: "", is_active: false }

type ResumeFormProps = {
    id?: number | null
    initial?: ResumeFormValues
    onSuccess: () => void
    onCancel: () => void
}

const ResumeForm = ({ id = null, initial, onSuccess, onCancel }: ResumeFormProps) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const editing = id !== null

    const {
        register,
        handleSubmit,
        setValue,
        setError,
        control,
        formState: { errors },
    } = useForm<ResumeFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<ResumeFormValues>(resumeInsertSchema),
    })
    const fileUrl = useWatch({ control, name: "file_url" })

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        // Editing changes label/file only; "current" is changed with the Set as current action.
        const payload = editing ? { label: values.label, file_url: values.file_url } : values
        startTransition(async () => {
            const result = await saveResume(id, payload)
            if (result.ok) {
                onSuccess()
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof ResumeFormValues, { message: messages[0] }),
            )
        })
    })

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <FormAlert message={formError} />

            <Field id="label" label="Label" error={errors.label} hint='For example "Resume 2026"'>
                <input id="label" type="text" maxLength={200} className={inputClass} disabled={pending} {...register("label")} />
            </Field>

            <div className="flex flex-col gap-2">
                <Field id="file_url" label="PDF URL" error={errors.file_url}>
                    <input id="file_url" type="text" className={inputClass} disabled={pending} {...register("file_url")} />
                </Field>
                <PdfUploader
                    folder="resumes"
                    label="Upload PDF"
                    disabled={pending}
                    onUploaded={(url) => setValue("file_url", url, { shouldDirty: true, shouldValidate: true })}
                />
                {fileUrl && (
                    <a
                        href={fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 underline dark:text-blue-400"
                    >
                        Open current file
                    </a>
                )}
            </div>

            {!editing && (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                    <input type="checkbox" className="checkbox border-2 border-gray-500 text-white checked:border-sky-500 checked:bg-sky-500 dark:border-gray-400" disabled={pending} {...register("is_active")} />
                    Make this the current resume
                </label>
            )}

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

export default ResumeForm
