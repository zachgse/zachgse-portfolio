"use client"

import { useState, useTransition } from "react"
import { useForm, useWatch } from "react-hook-form"
import { workExperienceInsertSchema } from "@/db/validation"
import { saveWorkExperience } from "@/app/admin/(dashboard)/work/actions"
import ImageUploader from "./ImageUploader"
import { Field, FormAlert, SafeImage, inputClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type WorkFormValues = {
    role: string
    company: string
    logo: string
    started_at: string
    ended_at: string
    current: boolean
    is_active: boolean
}

const empty: WorkFormValues = {
    role: "",
    company: "",
    logo: "",
    started_at: "",
    ended_at: "",
    current: false,
    is_active: true,
}

type WorkFormProps = {
    id?: number | null
    initial?: WorkFormValues
    onSuccess: () => void
    onCancel: () => void
}

// "Currently working here" sends ended_at: null (shown as Present).
const toPayload = (v: WorkFormValues) => ({
    role: v.role,
    company: v.company,
    logo: v.logo,
    started_at: v.started_at,
    ended_at: v.current ? null : v.ended_at,
    is_active: v.is_active,
})

const WorkForm = ({ id = null, initial, onSuccess, onCancel }: WorkFormProps) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const {
        register,
        handleSubmit,
        setValue,
        setError,
        control,
        formState: { errors },
    } = useForm<WorkFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<WorkFormValues>(workExperienceInsertSchema, toPayload),
    })
    const logo = useWatch({ control, name: "logo" })
    const current = useWatch({ control, name: "current" })

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        startTransition(async () => {
            const result = await saveWorkExperience(id, toPayload(values))
            if (result.ok) {
                onSuccess()
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof WorkFormValues, { message: messages[0] }),
            )
        })
    })

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <FormAlert message={formError} />

            <Field id="role" label="Role" error={errors.role}>
                <input id="role" type="text" maxLength={200} className={inputClass} disabled={pending} {...register("role")} />
            </Field>
            <Field id="company" label="Company" error={errors.company}>
                <input id="company" type="text" maxLength={200} className={inputClass} disabled={pending} {...register("company")} />
            </Field>

            <div className="flex flex-col gap-2">
                <Field id="logo" label="Logo URL or path" error={errors.logo} hint="http(s) URL or a path such as /assets/img/x.png">
                    <input id="logo" type="text" className={inputClass} disabled={pending} {...register("logo")} />
                </Field>
                <ImageUploader
                    folder="work"
                    label="Upload logo"
                    disabled={pending}
                    onUploaded={(url) => setValue("logo", url, { shouldDirty: true, shouldValidate: true })}
                />
                {logo && <SafeImage src={logo} alt="Logo preview" className="h-16 w-auto max-w-full rounded object-contain" />}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                <Field id="started_at" label="Started at" error={errors.started_at}>
                    <input id="started_at" type="date" className={inputClass} disabled={pending} {...register("started_at")} />
                </Field>
                <Field id="ended_at" label="Ended at" error={errors.ended_at}>
                    <input id="ended_at" type="date" className={inputClass} disabled={pending || current} {...register("ended_at")} />
                </Field>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
                <input type="checkbox" className="checkbox border-2 border-gray-500 text-white checked:border-sky-500 checked:bg-sky-500 dark:border-gray-400" disabled={pending} {...register("current")} />
                Currently working here
            </label>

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

export default WorkForm
