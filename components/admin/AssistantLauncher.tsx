"use client"

import { useEffect, useState } from "react"
import { Bot, X } from "lucide-react"
import AssistantChat from "@/components/admin/AssistantChat"

// Floating admin assistant button, in the same spot as the public Chatbot.
// The panel stays mounted while closed so the conversation survives toggling and admin navigation.
const AssistantLauncher = () => {
    const [isOpen, setIsOpen] = useState(false)

    useEffect(() => {
        if (!isOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false)
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [isOpen])

    return (
        <div className="fixed bottom-24 lg:bottom-8 right-4 z-50">
            <div
                id="assistant-panel"
                role="dialog"
                aria-label="AI assistant"
                className={`${isOpen ? "flex" : "hidden"} absolute bottom-14 right-0 w-[min(92vw,26rem)] flex-col gap-2 rounded-xl border border-gray-300 bg-white p-3 shadow-lg dark:border-[#3a3a3a] dark:bg-[#232323]`}
            >
                <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">AI assistant</p>
                    <button
                        type="button"
                        aria-label="Close assistant"
                        className="btn btn-ghost btn-xs btn-circle text-gray-800 dark:text-gray-200"
                        onClick={() => setIsOpen(false)}
                    >
                        <X size={16} />
                    </button>
                </div>
                <AssistantChat />
            </div>

            <button
                type="button"
                aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
                aria-expanded={isOpen}
                aria-controls="assistant-panel"
                onClick={() => setIsOpen((prev) => !prev)}
                className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-neutral text-neutral-content shadow-md"
            >
                {isOpen ? <X /> : <Bot />}
            </button>
        </div>
    )
}

export default AssistantLauncher
