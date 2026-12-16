"use client"

import clsx from "clsx"
import { ArrowUp, ChevronDown, Eraser } from "lucide-react"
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
    const triggerRef = useRef<HTMLButtonElement>(null)
    const closeRef = useRef<HTMLButtonElement>(null)
    const wasOpen = useRef(false)

    // The trigger and the panel replace each other, so focus has to move with them.
    useEffect(() => {
        if (isOpen) closeRef.current?.focus()
        else if (wasOpen.current && (document.activeElement === document.body || rootRef.current?.contains(document.activeElement))) triggerRef.current?.focus()
        wasOpen.current = isOpen
    }, [isOpen])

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
                ref={triggerRef}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => {
                    setIsOpen(true)
                    onOpenChange?.(true)
                }}
                className={clsx(
                    isOpen ? "hidden" : "flex",
                    "h-10 cursor-pointer items-center gap-2 rounded-xl bg-info px-4 text-sm font-medium text-white shadow-lg transition hover:brightness-110",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
                )}
            >
                {icon}
                {title}
            </button>
            <div
                id={panelId}
                role="dialog"
                aria-label={title}
                className={clsx(
                    isOpen ? "flex" : "hidden",
                    "absolute bottom-0 right-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-black shadow-xl cursor-default",
                    "dark:border-white/15 dark:bg-[#1c1c1c] dark:text-white",
                    "w-[min(342px,calc(100vw-2rem))] md:w-96 max-h-[min(450px,calc(100dvh-8rem))] md:max-h-[min(520px,calc(100dvh-8rem))]"
                )}
            >
                <div className="flex items-center gap-1 border-b border-neutral-200 py-1 pl-4 pr-1.5 dark:border-white/15">
                    <span aria-hidden className="shrink-0 text-info">{icon}</span>
                    <h2 className="min-w-0 flex-1 truncate pl-1.5 text-sm font-medium">{title}</h2>
                    <button
                        type="button"
                        aria-label="Clear chat"
                        title="Clear chat"
                        disabled={clearDisabled}
                        onClick={onClear}
                        className="cursor-pointer rounded-md p-2.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                        <Eraser size={16} aria-hidden />
                    </button>
                    <button
                        ref={closeRef}
                        type="button"
                        aria-label={`Close ${title}`}
                        onClick={() => setIsOpen(false)}
                        className="cursor-pointer rounded-md p-2 transition hover:bg-neutral-100 dark:hover:bg-white/10"
                    >
                        <ChevronDown size={20} aria-hidden />
                    </button>
                </div>
                <div className="flex min-h-0 flex-auto flex-col">{children}</div>
                {footer && (
                    <p className="border-t border-neutral-200 px-3 py-2 text-center text-[11px] text-neutral-500 dark:border-white/15 dark:text-neutral-400">
                        {footer}
                    </p>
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
        <div ref={ref} aria-live="polite" className="flex-auto min-h-0 flex flex-col gap-3 overflow-y-auto p-3">
            {children}
        </div>
    )
}

export const ChatIntro = ({ children }: { children: ReactNode }) => (
    <p className="text-xs text-neutral-500 dark:text-neutral-400">{children}</p>
)

export const ChatBubble = ({ role, children }: { role: "user" | "model"; children: ReactNode }) => (
    <div className={clsx("flex w-full", role === "model" ? "justify-start" : "justify-end")}>
        <div
            className={clsx(
                "max-w-[85%] whitespace-pre-wrap break-words rounded-xl text-[13px] px-3 py-2",
                role === "model"
                    ? "bg-neutral-100 text-left dark:bg-[#2a2a2a]"
                    : "bg-info text-white"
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
                className="cursor-pointer rounded-lg bg-info/10 px-2.5 py-1.5 text-left text-[13px] font-medium transition hover:bg-info/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-info/15 dark:hover:bg-info/25"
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
    <div className="border-t border-neutral-200 p-3 dark:border-white/15">
        <div
            className={clsx(
                "flex items-end gap-2 rounded-3xl border bg-neutral-50 p-1 pl-4 transition dark:bg-[#242424]",
                invalid
                    ? "border-red-500"
                    : "border-neutral-200 focus-within:border-info dark:border-white/5 dark:focus-within:border-info"
            )}
        >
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
                "block min-h-9 max-h-24 min-w-0 flex-1 resize-none field-sizing-content bg-transparent py-2 text-[13px] overflow-y-auto outline-none placeholder:text-neutral-500 disabled:opacity-60",
                className
            )}
        />
        <button
            type="submit"
            aria-label="Send message"
            disabled={sendDisabled}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-info text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
            <ArrowUp size={18} aria-hidden />
        </button>
        </div>
    </div>
)
