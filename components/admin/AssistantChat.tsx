"use client"

import { useEffect, useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import type { Content } from "@google/genai"
import type { ActionResult, AssistantResult, PendingAction } from "@/lib/assistant"
import { FormAlert, textareaClass } from "@/components/admin/ui"

type Item =
    | { kind: "user"; text: string }
    | { kind: "assistant"; text: string }
    | { kind: "action"; result: ActionResult }

const EXAMPLES = [
    "Hide the Sublime project",
    "List my certifications from IBM",
    "Show my 5 newest projects",
    "Add a tag 'Next.js' to my latest project",
]

const label = (key: string) => key.replace(/_/g, " ")

const formatValue = (value: unknown): string => {
    if (Array.isArray(value)) {
        return value
            .map((v) => (v && typeof v === "object" ? Object.values(v as Record<string, unknown>).join(" ") : String(v)))
            .join(", ")
    }
    if (value && typeof value === "object") return JSON.stringify(value)
    return String(value)
}

const statusText: Record<ActionResult["status"], string> = {
    done: "Done",
    failed: "Failed",
    declined: "Cancelled",
}

const AssistantChat = ({ compact = false }: { compact?: boolean }) => {
    const router = useRouter()
    const [items, setItems] = useState<Item[]>([])
    const [history, setHistory] = useState<Content[]>([])
    const [pending, setPending] = useState<PendingAction | null>(null)
    const [input, setInput] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const endRef = useRef<HTMLDivElement>(null)
    const inputId = useId()

    useEffect(() => {
        endRef.current?.scrollIntoView({ block: "end" })
    }, [items, pending, loading])

    const send = async (body: { message: string } | { decision: "approve" | "reject" }) => {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch("/api/admin/assistant", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ history, ...body }),
            })
            const data = (await res.json().catch(() => null)) as (AssistantResult & { error?: string }) | null
            if (!res.ok || !data || !("status" in data)) {
                setError(data?.error ?? "Something went wrong. Please try again.")
                return false
            }
            setHistory(data.history)
            const added: Item[] = data.actions.map((result) => ({ kind: "action", result }))
            if (data.status === "reply") {
                added.push({ kind: "assistant", text: data.text })
                setPending(null)
            } else {
                setPending(data.pending)
            }
            setItems((prev) => [...prev, ...added])
            if (data.mutated) router.refresh()
            return true
        } catch {
            setError("Network error. Please try again.")
            return false
        } finally {
            setLoading(false)
        }
    }

    const submit = async (text: string) => {
        const message = text.trim()
        if (!message || loading || pending) return
        setInput("")
        setItems((prev) => [...prev, { kind: "user", text: message }])
        const ok = await send({ message })
        if (!ok) {
            // Keep server history consistent: drop the unsent message from the transcript and restore the input.
            setItems((prev) => prev.slice(0, -1))
            setInput(message)
        }
    }

    const decide = (decision: "approve" | "reject") => {
        if (loading || !pending) return
        void send({ decision })
    }

    const reset = () => {
        setItems([])
        setHistory([])
        setPending(null)
        setError(null)
    }

    const locked = loading || pending !== null

    return (
        <section className={compact ? "flex flex-col gap-3" : "flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm dark:bg-[#232323]"}>
            <div
                className={`flex flex-col gap-3 overflow-y-auto pr-1 ${compact ? "h-[min(50vh,22rem)]" : "min-h-64 max-h-[60vh]"}`}
                aria-live="polite"
            >
                {items.length === 0 && !loading && (
                    <div className="flex flex-col gap-3 text-sm text-gray-600 dark:text-gray-400">
                        <p>Ask me to look up or change projects and certifications. Changes need your confirmation first.</p>
                        <div className="flex flex-wrap gap-2">
                            {EXAMPLES.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    className="btn btn-xs btn-outline text-gray-800 dark:text-gray-200"
                                    disabled={locked}
                                    onClick={() => void submit(example)}
                                >
                                    {example}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {items.map((item, i) => {
                    if (item.kind === "action") {
                        const { result } = item
                        const tone =
                            result.status === "done" ? "badge-success" : result.status === "failed" ? "badge-error" : "badge-ghost"
                        return (
                            <div key={i} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                                <span className={`badge badge-sm ${tone}`}>{statusText[result.status]}</span>
                                <span>
                                    {result.title}
                                    {result.error ? `: ${result.error}` : ""}
                                </span>
                            </div>
                        )
                    }
                    const mine = item.kind === "user"
                    return (
                        <div key={i} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                            <div
                                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                                    mine
                                        ? "bg-neutral text-neutral-content"
                                        : "bg-gray-100 text-gray-900 dark:bg-[#313131] dark:text-gray-100"
                                }`}
                            >
                                {item.text}
                            </div>
                        </div>
                    )
                })}

                {pending && (
                    <div className="rounded-xl border border-gray-300 p-3 text-sm dark:border-gray-600">
                        <p className="font-medium text-gray-900 dark:text-gray-100">Confirm: {pending.title}</p>
                        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-gray-700 dark:text-gray-300">
                            {Object.entries(pending.args).map(([key, value]) => (
                                <div key={key} className="contents">
                                    <dt className="font-medium capitalize">{label(key)}</dt>
                                    <dd className="break-words">{formatValue(value)}</dd>
                                </div>
                            ))}
                        </dl>
                        <div className="mt-3 flex gap-2">
                            <button type="button" className="btn btn-neutral btn-sm" disabled={loading} onClick={() => decide("approve")}>
                                Confirm
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline btn-sm text-gray-800 dark:text-gray-200"
                                disabled={loading}
                                onClick={() => decide("reject")}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                {loading && (
                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <span className="loading loading-dots loading-sm" aria-hidden="true" />
                        <span>Thinking...</span>
                    </div>
                )}
                <div ref={endRef} />
            </div>

            <FormAlert message={error} />

            <form
                className={compact ? "flex flex-col gap-2" : "flex flex-col gap-2 sm:flex-row sm:items-end"}
                onSubmit={(e) => {
                    e.preventDefault()
                    void submit(input)
                }}
            >
                <label htmlFor={inputId} className="sr-only">
                    Message
                </label>
                <textarea
                    id={inputId}
                    className={`${textareaClass} min-h-12 flex-1`}
                    rows={2}
                    maxLength={4000}
                    value={input}
                    disabled={locked}
                    placeholder={pending ? "Confirm or cancel the action above first" : "Ask the assistant..."}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault()
                            void submit(input)
                        }
                    }}
                />
                <div className="flex gap-2">
                    <button type="submit" className="btn btn-neutral btn-sm sm:btn-md" disabled={locked || input.trim() === ""}>
                        Send
                    </button>
                    <button
                        type="button"
                        className="btn btn-ghost btn-sm text-gray-800 dark:text-gray-200 sm:btn-md"
                        disabled={loading || items.length === 0}
                        onClick={reset}
                    >
                        New chat
                    </button>
                </div>
            </form>
        </section>
    )
}

export default AssistantChat
