"use client"

import { useState, useTransition } from "react"
import { useForm, useWatch } from "react-hook-form"
import { certificationInsertSchema } from "@/db/validation"
import { saveCertification } from "@/app/admin/(dashboard)/certifications/actions"
import ImageUploader from "./ImageUploader"
import { Field, FormAlert, SafeImage, inputClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type CertificationFormValues = {
    title: string
    issuer: string
    url: string
    icon: string
    image: string
    achieved_at: string
    is_active: boolean
}

const empty: CertificationFormValues = {
    title: "",
    issuer: "",
    url: "",
    icon: "",
    image: "",
    achieved_at: "",
    is_active: true,
}

type CertificationFormProps = {
    id?: number | null
    initial?: CertificationFormValues
    onSuccess: () => void
    onCancel: () => void
}

const CertificationForm = ({ id = null, initial, onSuccess, onCancel }: CertificationFormProps) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const {
        register,
        handleSubmit,
        setValue,
        setError,
        control,
        formState: { errors },
    } = useForm<CertificationFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<CertificationFormValues>(certificationInsertSchema),
    })
    const icon = useWatch({ control, name: "icon" })
    const image = useWatch({ control, name: "image" })

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        startTransition(async () => {
            const result = await saveCertification(id, values)
            if (result.ok) {
                onSuccess()
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof CertificationFormValues, { message: messages[0] }),
            )
        })
    })

    const imageBlock = (name: "icon" | "image", label: string, value: string) => (
        <div className="flex flex-col gap-2">
            <Field id={name} label={`${label} URL`} error={errors[name]}>
                <input id={name} type="text" className={inputClass} disabled={pending} {...register(name)} />
            </Field>
            <ImageUploader
                folder="certifications"
                label={`Upload ${label.toLowerCase()}`}
                disabled={pending}
                onUploaded={(url) => setValue(name, url, { shouldDirty: true, shouldValidate: true })}
            />
            {value && <SafeImage src={value} alt={`${label} preview`} className="h-20 w-auto max-w-full rounded object-contain" />}
        </div>
    )

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <FormAlert message={formError} />

            <Field id="title" label="Title" error={errors.title}>
                <input id="title" type="text" maxLength={200} className={inputClass} disabled={pending} {...register("title")} />
            </Field>
            <Field id="issuer" label="Issuer" error={errors.issuer}>
                <input id="issuer" type="text" maxLength={200} className={inputClass} disabled={pending} {...register("issuer")} />
            </Field>
            <Field id="url" label="Credential URL" error={errors.url}>
                <input id="url" type="url" className={inputClass} disabled={pending} {...register("url")} />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
                {imageBlock("icon", "Icon", icon)}
                {imageBlock("image", "Image", image)}
            </div>

            <Field id="achieved_at" label="Achieved at" error={errors.achieved_at}>
                <input id="achieved_at" type="date" className={inputClass} disabled={pending} {...register("achieved_at")} />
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

export default CertificationForm
