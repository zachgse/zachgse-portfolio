"use client"

import { useId, useRef, useState, useTransition } from "react"
import { uploadImage } from "@/app/admin/(dashboard)/upload/actions"

type Props = {
    folder: "projects" | "certifications" | "skills" | "work" | "profile"
    label: string
    onUploaded: (url: string) => void
    disabled?: boolean
}

const MAX_BYTES = 5 * 1024 * 1024

const ImageUploader = ({ folder, label, onUploaded, disabled }: Props) => {
    const id = useId()
    const inputRef = useRef<HTMLInputElement>(null)
    const [error, setError] = useState<string | null>(null)
    const [pending, startTransition] = useTransition()

    const onChange = (file: File | undefined) => {
        if (!file) return
        setError(null)
        if (file.size > MAX_BYTES) {
            setError("Image must be 5 MB or smaller")
            if (inputRef.current) inputRef.current.value = ""
            return
        }
        const body = new FormData()
        body.set("folder", folder)
        body.set("file", file)
        startTransition(async () => {
            try {
                const result = await uploadImage(body)
                if ("error" in result) setError(result.error)
                else onUploaded(result.url)
            } catch {
                setError("Upload failed")
            } finally {
                if (inputRef.current) inputRef.current.value = ""
            }
        })
    }

    return (
        <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {label}
            </label>
            <input
                id={id}
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={disabled || pending}
                onChange={(e) => onChange(e.target.files?.[0])}
                className="file-input w-full min-w-0 border border-gray-300 bg-white text-gray-900 dark:border-white/20 dark:bg-[#313131] dark:text-gray-100"
                aria-describedby={error ? `${id}-error` : undefined}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
                {pending ? "Uploading..." : "JPEG, PNG or WebP, up to 5 MB"}
            </p>
            {error && (
                <p id={`${id}-error`} role="alert" className="text-sm text-red-600 dark:text-red-400">
                    {error}
                </p>
            )}
        </div>
    )
}

export default ImageUploader
