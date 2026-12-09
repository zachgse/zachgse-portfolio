"use client"

import { useState, useTransition } from "react"
import { useForm, useWatch } from "react-hook-form"
import { profileInsertSchema } from "@/db/validation"
import { saveProfile } from "@/app/admin/(dashboard)/about/actions"
import ImageUploader from "./ImageUploader"
import { Field, FormAlert, SafeImage, inputClass, textareaClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type AboutFormValues = {
    name: string
    photo: string
    email: string
    bio: string
}

const empty: AboutFormValues = { name: "", photo: "", email: "", bio: "" }

const AboutForm = ({ initial }: { initial?: AboutFormValues }) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)
    const [pending, startTransition] = useTransition()

    const {
        register,
        handleSubmit,
        setValue,
        setError,
        control,
        formState: { errors },
    } = useForm<AboutFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<AboutFormValues>(profileInsertSchema),
    })
    const photo = useWatch({ control, name: "photo" })

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        setSaved(false)
        startTransition(async () => {
            const result = await saveProfile(values)
            if (result.ok) {
                setSaved(true)
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof AboutFormValues, { message: messages[0] }),
            )
        })
    })

    return (
        <form
            onSubmit={onSubmit}
            onChange={() => setSaved(false)}
            noValidate
            className="flex max-w-2xl flex-col gap-5 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 dark:border-gray-700 dark:bg-[#232323]"
        >
            <FormAlert message={formError} />
            {saved && (
                <div role="status" className="alert alert-success alert-soft text-sm">
                    Saved
                </div>
            )}

            <Field id="name" label="Name" error={errors.name}>
                <input id="name" type="text" maxLength={120} className={inputClass} disabled={pending} {...register("name")} />
            </Field>

            <div className="flex flex-col gap-2">
                <Field id="photo" label="Photo URL or path" error={errors.photo} hint="http(s) URL or a path such as /assets/img/x.png">
                    <input id="photo" type="text" className={inputClass} disabled={pending} {...register("photo")} />
                </Field>
                <ImageUploader
                    folder="profile"
                    label="Upload photo"
                    disabled={pending}
                    onUploaded={(url) => {
                        setSaved(false)
                        setValue("photo", url, { shouldDirty: true, shouldValidate: true })
                    }}
                />
                {photo && <SafeImage src={photo} alt="Photo preview" className="h-32 w-auto max-w-full rounded object-contain" />}
            </div>

            <Field id="email" label="Email" error={errors.email}>
                <input id="email" type="email" maxLength={254} className={inputClass} disabled={pending} {...register("email")} />
            </Field>
            <Field id="bio" label="Bio" error={errors.bio}>
                <textarea id="bio" rows={8} maxLength={10000} className={textareaClass} disabled={pending} {...register("bio")} />
            </Field>

            <div>
                <button type="submit" className="btn btn-neutral" disabled={pending}>
                    {pending && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                    {pending ? "Saving" : "Save"}
                </button>
            </div>
        </form>
    )
}

export default AboutForm
