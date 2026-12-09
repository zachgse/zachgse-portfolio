"use client"

import clsx from "clsx"
import { CircleX, SendHorizontal } from "lucide-react"
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { Comment } from "react-loader-spinner"

// Shared chat UI for the public Chatbot and the admin assistant: floating button + popup panel,
// message list, bubbles, typing indicator and input. Each chat keeps its own state and API calls.

type ChatWidgetProps = {
    /** Accessible name of the chat, e.g. "chat" or "AI assistant". */
    label: string
    /** Icon shown on the floating button. */
    icon: ReactNode
    /** Small caption at the bottom of the panel. */
    footer?: ReactNode
    /** Extra icon buttons shown next to the close button. */
    actions?: ReactNode
    /** Called when the panel opens or closes (e.g. to load the chat body on first open). */
    onOpenChange?: (open: boolean) => void
    children: ReactNode
}

/** Floating chat button with its popup panel. The panel stays mounted while closed, so state inside it survives toggling. */
export const ChatWidget = ({ label, icon, footer, actions, onOpenChange, children }: ChatWidgetProps) => {
    const [isOpen, setIsOpen] = useState(false)
    const panelId = useId()
    const rootRef = useRef<HTMLDivElement>(null)

    // Close on Escape or on a press outside the button and panel.
    // pointerdown (not click) so a button that removes itself on click still counts as inside.
    useEffect(() => {
        if (!isOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false)
        }
        const onPointerDown = (e: PointerEvent) => {
            if (rootRef.current && !e.composedPath().includes(rootRef.current)) setIsOpen(false)
        }
        window.addEventListener("keydown", onKey)
        document.addEventListener("pointerdown", onPointerDown)
        return () => {
            window.removeEventListener("keydown", onKey)
            document.removeEventListener("pointerdown", onPointerDown)
        }
    }, [isOpen])

    return (
        <div ref={rootRef} className="fixed lg:bottom-8 bottom-24 right-4 z-50">
            <button
                type="button"
                aria-label={isOpen ? `Close ${label}` : `Open ${label}`}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => {
                    setIsOpen(!isOpen)
                    onOpenChange?.(!isOpen)
                }}
                className="bg-info text-white rounded-full h-12 w-12 flex items-center justify-center cursor-pointer"
            >
                {icon}
            </button>
            <div
                id={panelId}
                role="dialog"
                aria-label={label}
                className={clsx(
                    isOpen ? "flex" : "hidden",
                    "absolute bottom-12 right-2 flex-col bg-white dark:bg-[#212121] border border-gray-300 dark:border-[#212121] rounded-lg",
                    "md:w-96 w-[342px] md:h-[500px] h-[450px] text-black dark:text-white px-4 pt-6 pb-4 cursor-default"
                )}
            >
                <div className="absolute top-2 right-2 flex items-center gap-2">
                    {actions}
                    <button type="button" aria-label={`Close ${label}`} onClick={() => setIsOpen(false)}>
                        <CircleX className="text-black dark:text-white cursor-pointer" size={18} />
                    </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col gap-2">{children}</div>
                {footer && (
                    <p className="w-full absolute bottom-1 left-0 text-center text-gray-500 text-[10px]">{footer}</p>
                )}
            </div>
        </div>
    )
}

/** Scrollable message list that sticks to the newest message, including when the panel is reopened. */
export const ChatMessages = ({ children }: { children: ReactNode }) => {
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const el = ref.current
        if (!el) return
        const toBottom = (behavior: ScrollBehavior) => el.scrollTo({ top: el.scrollHeight, behavior })
        toBottom("auto")
        const onContent = new MutationObserver(() => toBottom("smooth"))
        onContent.observe(el, { childList: true, subtree: true, characterData: true })
        const onResize = new ResizeObserver(() => toBottom("auto"))
        onResize.observe(el)
        return () => {
            onContent.disconnect()
            onResize.disconnect()
        }
    }, [])

    return (
        <div ref={ref} aria-live="polite" className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto">
            {children}
        </div>
    )
}

export const ChatBubble = ({ role, children }: { role: "user" | "model"; children: ReactNode }) => (
    <div className={clsx("flex w-full", role === "model" ? "justify-start" : "justify-end")}>
        <div
            className={clsx(
                "max-w-[80%] whitespace-pre-wrap break-words border rounded-lg text-xs p-2",
                role === "model" ? "border-gray-300 text-left" : "border-info bg-info text-right text-white"
            )}
        >
            {children}
        </div>
    </div>
)

export const ChatTyping = () => (
    <div className="flex justify-start">
        <Comment
            visible={true}
            height="28"
            width="28"
            ariaLabel="comment-loading"
            color="black"
            backgroundColor="#e1e1e1"
        />
    </div>
)

type ChatInputProps = ComponentProps<"textarea"> & {
    /** Shows the red error border. */
    invalid?: boolean
    sendDisabled?: boolean
}

/** Message box with a send button. Must sit inside a <form>: Enter (without Shift) and the button submit it. */
export const ChatInput = ({ invalid, sendDisabled, className, onKeyDown, ...props }: ChatInputProps) => (
    <div className="relative mt-auto">
        <textarea
            {...props}
            onKeyDown={(e) => {
                onKeyDown?.(e)
                if (e.defaultPrevented) return
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    e.currentTarget.form?.requestSubmit()
                }
            }}
            className={clsx(
                "block border text-xs w-full h-24 p-2 overflow-y-auto pr-6 disabled:opacity-60",
                invalid
                    ? "border-red-500 hover:border-red-500 focus:outline-red-500"
                    : "border-gray-300 hover:border-gray-300 focus:outline-gray-300",
                className
            )}
        />
        <button
            type="submit"
            aria-label="Send message"
            disabled={sendDisabled}
            className="absolute right-2 bottom-12 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
        >
            <SendHorizontal size={16} />
        </button>
    </div>
)
