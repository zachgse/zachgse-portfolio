"use client"

import { useRef, useState, useTransition } from "react"
import { useFieldArray, useForm } from "react-hook-form"
import { projectInsertSchema } from "@/db/validation"
import { saveProject } from "@/app/admin/(dashboard)/projects/actions"
import ImageUploader from "./ImageUploader"
import { Field, FormAlert, firstMessage, SafeImage, inputClass, textareaClass } from "./ui"
import { zodResolver } from "./zodResolver"

export type ProjectFormValues = {
    name: string
    slug: string
    description: string
    tags: { tag: string }[]
    images: { url: string }[]
    preview_url: string
    github_url: string
    developed_at: string
    is_active: boolean
}

const toPayload = (v: ProjectFormValues) => ({
    ...v,
    preview_url: v.preview_url.trim() || null,
    github_url: v.github_url.trim() || null,
})

const slugify = (s: string) =>
    s
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 100)

const empty: ProjectFormValues = {
    name: "",
    slug: "",
    description: "",
    tags: [],
    images: [],
    preview_url: "",
    github_url: "",
    developed_at: "",
    is_active: true,
}

type ProjectFormProps = {
    id?: number | null
    initial?: ProjectFormValues
    onSuccess: () => void
    onCancel: () => void
}

const ProjectForm = ({ id = null, initial, onSuccess, onCancel }: ProjectFormProps) => {
    const [formError, setFormError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()
    const [tagInput, setTagInput] = useState("")
    const slugTouched = useRef(id !== null)

    const {
        register,
        handleSubmit,
        setValue,
        setError,
        control,
        formState: { errors },
    } = useForm<ProjectFormValues>({
        defaultValues: initial ?? empty,
        resolver: zodResolver<ProjectFormValues>(projectInsertSchema, toPayload),
    })
    const tags = useFieldArray({ control, name: "tags" })
    const images = useFieldArray({ control, name: "images" })

    const addTag = () => {
        const value = tagInput.trim()
        if (!value) return
        if (!tags.fields.some((t) => t.tag.toLowerCase() === value.toLowerCase())) tags.append({ tag: value })
        setTagInput("")
    }

    const onSubmit = handleSubmit((values) => {
        setFormError(null)
        startTransition(async () => {
            const result = await saveProject(id, toPayload(values))
            if (result.ok) {
                onSuccess()
                return
            }
            setFormError(result.formError ?? null)
            Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
                setError(field as keyof ProjectFormValues, { message: messages[0] }),
            )
        })
    })

    const nameField = register("name")
    const slugField = register("slug")

    return (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
            <FormAlert message={formError} />

            <Field id="name" label="Name" error={errors.name}>
                <input
                    id="name"
                    type="text"
                    maxLength={120}
                    className={inputClass}
                    disabled={pending}
                    {...nameField}
                    onChange={(e) => {
                        nameField.onChange(e)
                        if (!slugTouched.current) setValue("slug", slugify(e.target.value))
                    }}
                />
            </Field>

            <Field id="slug" label="Slug" error={errors.slug} hint="Lowercase letters, numbers and dashes">
                <input
                    id="slug"
                    type="text"
                    maxLength={100}
                    className={inputClass}
                    disabled={pending}
                    {...slugField}
                    onChange={(e) => {
                        slugTouched.current = true
                        slugField.onChange(e)
                    }}
                />
            </Field>

            <Field id="description" label="Description" error={errors.description}>
                <textarea
                    id="description"
                    rows={8}
                    maxLength={10000}
                    className={textareaClass}
                    disabled={pending}
                    {...register("description")}
                />
            </Field>

            <Field id="tag-input" label="Tags" error={errors.tags}>
                <div className="flex flex-wrap gap-2">
                    <input
                        id="tag-input"
                        type="text"
                        maxLength={50}
                        value={tagInput}
                        disabled={pending}
                        className={inputClass}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault()
                                addTag()
                            }
                        }}
                    />
                    <button type="button" className="btn btn-neutral" onClick={addTag} disabled={pending}>
                        Add
                    </button>
                </div>
                <ul className="flex flex-wrap gap-2 pt-1" aria-label="Current tags">
                    {tags.fields.map((field, index) => (
                        <li key={field.id} className="badge badge-lg gap-1 bg-gray-100 text-gray-800 dark:bg-[#313131] dark:text-gray-100">
                            {field.tag}
                            <button
                                type="button"
                                onClick={() => tags.remove(index)}
                                aria-label={`Remove tag ${field.tag}`}
                                className="cursor-pointer font-bold"
                                disabled={pending}
                            >
                                x
                            </button>
                        </li>
                    ))}
                </ul>
            </Field>

            <div className="flex flex-col gap-3">
                <ImageUploader
                    folder="projects"
                    label="Upload image"
                    disabled={pending}
                    onUploaded={(url) => images.append({ url })}
                />
                {firstMessage(errors.images) && (
                    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                        {firstMessage(errors.images)}
                    </p>
                )}
                <ul className="flex flex-col gap-2">
                    {images.fields.map((field, index) => (
                        <li key={field.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 p-2 dark:border-gray-600">
                            <SafeImage src={field.url} alt={`Project image ${index + 1}`} className="h-16 w-24 rounded object-cover" />
                            <span className="min-w-0 flex-1 truncate text-xs text-gray-600 dark:text-gray-400">
                                {index === 0 && (
                                    <span className="mr-2 inline-block rounded bg-sky-100 px-2 py-0.5 font-medium text-sky-800 dark:bg-sky-900/60 dark:text-sky-200">
                                        Thumbnail
                                    </span>
                                )}
                                {field.url}
                            </span>
                            {index > 0 && (
                                <button type="button" className="btn btn-xs btn-outline border-gray-400 text-gray-800 dark:border-gray-500 dark:text-gray-200" disabled={pending} onClick={() => images.move(index, 0)} aria-label={`Make image ${index + 1} the thumbnail`}>
                                    Make thumbnail
                                </button>
                            )}
                            <button type="button" className="btn btn-xs btn-error btn-soft" disabled={pending} onClick={() => images.remove(index)} aria-label={`Remove image ${index + 1}`}>
                                Remove
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                <Field id="preview_url" label="Preview URL" error={errors.preview_url}>
                    <input id="preview_url" type="url" className={inputClass} disabled={pending} {...register("preview_url")} />
                </Field>
                <Field id="github_url" label="GitHub URL" error={errors.github_url}>
                    <input id="github_url" type="url" className={inputClass} disabled={pending} {...register("github_url")} />
                </Field>
            </div>

            <Field id="developed_at" label="Developed at" error={errors.developed_at}>
                <input id="developed_at" type="date" className={inputClass} disabled={pending} {...register("developed_at")} />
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


export default ProjectForm
