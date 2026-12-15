import type { ReactNode } from "react"

export const inputClass =
    "input w-full min-w-0 border border-gray-300 bg-white text-gray-900 dark:border-white/20 dark:bg-[#313131] dark:text-gray-100"
export const textareaClass =
    "textarea w-full min-w-0 border border-gray-300 bg-white text-gray-900 dark:border-white/20 dark:bg-[#313131] dark:text-gray-100"

/** First message found in a (possibly nested) react-hook-form error object. */
export const firstMessage = (err: unknown): string | undefined => {
    if (!err || typeof err !== "object") return undefined
    const e = err as Record<string, unknown>
    if (typeof e.message === "string") return e.message
    for (const value of Object.values(e)) {
        const found = firstMessage(value)
        if (found) return found
    }
    return undefined
}

export const Field = ({
    id,
    label,
    error,
    hint,
    children,
}: {
    id: string
    label: string
    error?: unknown
    hint?: string
    children: ReactNode
}) => {
    const message = firstMessage(error)
    return (
        <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={id} className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {label}
            </label>
            {children}
            {hint && !message && <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
            {message && (
                <p id={`${id}-error`} role="alert" className="text-sm text-red-600 dark:text-red-400">
                    {message}
                </p>
            )}
        </div>
    )
}

export const FormAlert = ({ message }: { message?: string | null }) =>
    message ? (
        <div role="alert" className="alert alert-error alert-soft text-sm">
            {message}
        </div>
    ) : null

/** Image preview that only renders root-relative paths or https URLs. */
export const SafeImage = ({ src, alt, className }: { src: string; alt: string; className?: string }) => {
    const ok = src.startsWith("/") ? !src.startsWith("//") : /^https:\/\//i.test(src)
    if (!ok) return <span className="text-xs text-red-600 dark:text-red-400">Invalid image URL</span>
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={className} loading="lazy" referrerPolicy="no-referrer" />
}
