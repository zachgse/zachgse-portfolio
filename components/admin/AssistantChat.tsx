"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Bot, RotateCcw } from "lucide-react"
import type { Content } from "@google/genai"
import type { ActionResult, AssistantResult, PendingAction } from "@/lib/assistant"
import { FormAlert } from "@/components/admin/ui"
import { ChatBubble, ChatInput, ChatMessages, ChatTyping, ChatWidget } from "@/components/reusable/Chat"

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

// Floating admin assistant, built on the same chat UI as the public Chatbot.
// The panel stays mounted while closed, so the conversation survives toggling and admin navigation.
const AssistantChat = () => {
    const router = useRouter()
    const [items, setItems] = useState<Item[]>([])
    const [history, setHistory] = useState<Content[]>([])
    const [pending, setPending] = useState<PendingAction | null>(null)
    const [input, setInput] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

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
        <ChatWidget
            label="AI assistant"
            icon={<Bot />}
            footer="AI-powered admin assistant with Google Gemini"
            actions={
                <button
                    type="button"
                    aria-label="New chat"
                    title="New chat"
                    className="cursor-pointer text-black disabled:cursor-not-allowed disabled:opacity-40 dark:text-white"
                    disabled={loading || items.length === 0}
                    onClick={reset}
                >
                    <RotateCcw size={16} />
                </button>
            }
        >
            <form
                className="flex min-h-0 flex-1 flex-col gap-2"
                onSubmit={(e) => {
                    e.preventDefault()
                    void submit(input)
                }}
            >
                <ChatMessages>
                    <ChatBubble role="model">
                        Ask me to look up or change your projects and certifications. Changes need your confirmation first.
                    </ChatBubble>

                    {items.length === 0 && !loading && (
                        <div className="flex flex-wrap gap-2">
                            {EXAMPLES.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    className="cursor-pointer rounded-lg border border-gray-300 px-2 py-1 text-xs hover:bg-gray-100 disabled:opacity-60 dark:hover:bg-[#313131]"
                                    disabled={locked}
                                    onClick={() => void submit(example)}
                                >
                                    {example}
                                </button>
                            ))}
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
                        return (
                            <ChatBubble key={i} role={item.kind === "user" ? "user" : "model"}>
                                {item.text}
                            </ChatBubble>
                        )
                    })}

                    {pending && (
                        <div className="rounded-lg border border-gray-300 p-2 text-xs">
                            <p className="font-medium">Confirm: {pending.title}</p>
                            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-gray-700 dark:text-gray-300">
                                {Object.entries(pending.args).map(([key, value]) => (
                                    <div key={key} className="contents">
                                        <dt className="font-medium capitalize">{label(key)}</dt>
                                        <dd className="break-words">{formatValue(value)}</dd>
                                    </div>
                                ))}
                            </dl>
                            <div className="mt-3 flex gap-2">
                                <button
                                    type="button"
                                    className="btn btn-info btn-xs text-white"
                                    disabled={loading}
                                    onClick={() => decide("approve")}
                                >
                                    Confirm
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-outline btn-xs text-gray-800 dark:text-gray-200"
                                    disabled={loading}
                                    onClick={() => decide("reject")}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {loading && <ChatTyping />}
                </ChatMessages>

                <FormAlert message={error} />

                <ChatInput
                    aria-label="Message"
                    maxLength={4000}
                    value={input}
                    disabled={locked}
                    placeholder={pending ? "Confirm or cancel the action above first" : "Ask the assistant..."}
                    onChange={(e) => setInput(e.target.value)}
                    sendDisabled={locked || input.trim() === ""}
                />
            </form>
        </ChatWidget>
    )
}

export default AssistantChat
