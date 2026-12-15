"use client"

import { useState, useTransition } from "react"
import { useForm, useWatch } from "react-hook-form"
import { skillInsertSchema } from "@/db/validation"
import { saveSkill } from "@/app/admin/(dashboard)/skills/actions"
import ImageUploader from "./ImageUploader"
import { Field, FormAlert, SafeImage, inputClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type SkillFormValues = {
    name: string
    icon: string
    row: 1 | 2
    sort_order: number
    is_active: boolean
}

const empty: SkillFormValues = { name: "", icon: "", row: 1, sort_order: 0, is_active: true }

type SkillFormProps = {
    id?: number | null
    initial?: SkillFormValues
    onSuccess: () => void
    onCancel: () => void
}

const SkillForm = ({ id = null, initial, onSuccess, onCancel }: SkillFormProps) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const {
        register,
        handleSubmit,
        setValue,
        setError,
        control,
        formState: { errors },
    } = useForm<SkillFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<SkillFormValues>(skillInsertSchema),
    })
    const icon = useWatch({ control, name: "icon" })

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        startTransition(async () => {
            const result = await saveSkill(id, values)
            if (result.ok) {
                onSuccess()
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof SkillFormValues, { message: messages[0] }),
            )
        })
    })

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <FormAlert message={formError} />

            <Field id="name" label="Name" error={errors.name}>
                <input id="name" type="text" maxLength={100} className={inputClass} disabled={pending} {...register("name")} />
            </Field>

            <div className="flex flex-col gap-2">
                <Field id="icon" label="Icon URL or path" error={errors.icon} hint="http(s) URL or a path such as /assets/img/x.png">
                    <input id="icon" type="text" className={inputClass} disabled={pending} {...register("icon")} />
                </Field>
                <ImageUploader
                    folder="skills"
                    label="Upload icon"
                    disabled={pending}
                    onUploaded={(url) => setValue("icon", url, { shouldDirty: true, shouldValidate: true })}
                />
                {icon && <SafeImage src={icon} alt="Icon preview" className="h-16 w-auto max-w-full rounded object-contain" />}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                <Field id="row" label="Marquee row" error={errors.row}>
                    <select id="row" className="select w-full border border-gray-300 bg-white text-gray-900 dark:border-white/20 dark:bg-[#313131] dark:text-gray-100" disabled={pending} {...register("row", { valueAsNumber: true })}>
                        <option value={1}>Row 1</option>
                        <option value={2}>Row 2</option>
                    </select>
                </Field>
                <Field id="sort_order" label="Sort order" error={errors.sort_order} hint="Lower numbers come first">
                    <input id="sort_order" type="number" step={1} className={inputClass} disabled={pending} {...register("sort_order", { valueAsNumber: true })} />
                </Field>
            </div>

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

export default SkillForm
