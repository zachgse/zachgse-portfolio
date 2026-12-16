"use client"

import clsx from "clsx"
import { Eraser, Send, X } from "lucide-react"
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { Comment } from "react-loader-spinner"

// Shared chat UI for the public Chatbot and the admin assistant: floating button + popup panel,
// message list, bubbles, typing indicator and input. Each chat keeps its own state and API calls.

type ChatWidgetProps = {
    /** Title in the panel header, also the accessible name of the chat. */
    title: string
    /** Icon shown on the floating button. */
    icon: ReactNode
    /** Small caption at the bottom of the panel. */
    footer?: ReactNode
    onClear: () => void
    clearDisabled?: boolean
    /** Called when the panel opens or closes (e.g. to load the chat body on first open). */
    onOpenChange?: (open: boolean) => void
    children: ReactNode
}

/** Floating chat button with its popup panel. The panel stays mounted while closed, so state inside it survives toggling. */
export const ChatWidget = ({ title, icon, footer, onClear, clearDisabled, onOpenChange, children }: ChatWidgetProps) => {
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
                aria-label={isOpen ? `Close ${title}` : `Open ${title}`}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => {
                    setIsOpen(!isOpen)
                    onOpenChange?.(!isOpen)
                }}
                className="bg-info text-white rounded-full h-14 w-14 flex items-center justify-center cursor-pointer shadow-lg transition hover:brightness-110"
            >
                {isOpen ? <X /> : icon}
            </button>
            <div
                id={panelId}
                role="dialog"
                aria-label={title}
                className={clsx(
                    isOpen ? "flex" : "hidden",
                    "absolute bottom-16 right-0 flex-col overflow-hidden rounded-xl border border-info/30 bg-white shadow-xl dark:bg-[#212121]",
                    "w-[min(342px,calc(100vw-2rem))] md:w-96 h-[min(450px,calc(100dvh-11rem))] md:h-[min(520px,calc(100dvh-11rem))] text-black dark:text-white cursor-default"
                )}
            >
                <div className="flex items-center gap-1 bg-info py-2 pl-4 pr-2 text-white">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h2>
                    <button
                        type="button"
                        disabled={clearDisabled}
                        onClick={onClear}
                        className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                        <Eraser size={14} aria-hidden />
                        Clear chat
                    </button>
                    <button
                        type="button"
                        aria-label={`Close ${title}`}
                        onClick={() => setIsOpen(false)}
                        className="cursor-pointer rounded-md p-2 transition hover:bg-white/15"
                    >
                        <X size={18} />
                    </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col">{children}</div>
                {footer && <p className="pb-1.5 text-center text-[10px] text-gray-500">{footer}</p>}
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
        <div ref={ref} aria-live="polite" className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto p-3">
            {children}
        </div>
    )
}

export const ChatBubble = ({ role, children }: { role: "user" | "model"; children: ReactNode }) => (
    <div className={clsx("flex w-full", role === "model" ? "justify-start" : "justify-end")}>
        <div
            className={clsx(
                "max-w-[85%] whitespace-pre-wrap break-words border rounded-lg text-[13px] px-3 py-2",
                role === "model" ? "border-info/30 bg-info/5 text-left dark:bg-info/10" : "border-info bg-info text-white"
            )}
        >
            {children}
        </div>
    </div>
)

export const ChatSuggestions = ({
    items,
    disabled,
    onSelect,
}: {
    items: readonly string[]
    disabled?: boolean
    onSelect: (item: string) => void
}) => (
    <div className="flex flex-col items-start gap-2">
        {items.map((item) => (
            <button
                key={item}
                type="button"
                disabled={disabled}
                onClick={() => onSelect(item)}
                className="cursor-pointer rounded-full border border-info/40 px-3 py-1 text-left text-xs transition hover:bg-info/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {item}
            </button>
        ))}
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
    <div className="mt-auto flex items-end gap-2 border-t border-info/20 p-3">
        <textarea
            rows={1}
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
                "block min-h-10 max-h-24 min-w-0 flex-1 resize-none field-sizing-content rounded-lg border bg-transparent px-3 py-2.5 text-[13px] overflow-y-auto outline-none focus:ring-1 disabled:opacity-60",
                invalid
                    ? "border-red-500 focus:ring-red-500"
                    : "border-info/40 focus:border-info focus:ring-info",
                className
            )}
        />
        <button
            type="submit"
            aria-label="Send message"
            disabled={sendDisabled}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-info text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
            <Send size={16} />
        </button>
    </div>
)
