"use client"

import { useState, useTransition } from "react"
import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Eye, EyeOff, Loader2, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { ActionResult } from "./types"

type ExtraAction = {
    label: string
    icon?: ReactNode
    /** Runs in a transition; the table is refreshed afterwards. */
    run: () => Promise<unknown>
    /** Toast shown when `run` succeeds. Defaults to "<label> done". */
    successMessage?: string
}

type RowActionsProps = {
    id: number
    label: string
    onEdit: () => void
    isActive?: boolean
    toggleActive?: (formData: FormData) => Promise<void>
    /** Optional: adds a Delete item that asks for confirmation first. */
    onDelete?: (id: number) => Promise<ActionResult>
    /** Optional: extra items shown after Edit (e.g. "Set as current"). */
    extraActions?: ExtraAction[]
}

/** "⋯" menu for an admin table row: Edit, extras, Activate/Deactivate through a server action, and optional Delete. */
const RowActions = ({ id, label, onEdit, isActive = false, toggleActive, onDelete, extraActions }: RowActionsProps) => {
    const router = useRouter()
    const [pending, startTransition] = useTransition()
    const [confirmOpen, setConfirmOpen] = useState(false)
    const [deleteError, setDeleteError] = useState<string | null>(null)

    const onToggle = () => {
        if (!toggleActive) return
        const formData = new FormData()
        formData.set("id", String(id))
        formData.set("active", String(!isActive))
        startTransition(async () => {
            try {
                await toggleActive(formData)
                toast.success(`${label} ${isActive ? "deactivated" : "activated"}`)
                router.refresh()
            } catch {
                toast.error(`Could not ${isActive ? "deactivate" : "activate"} ${label}`)
            }
        })
    }

    const onExtra = (action: ExtraAction) => {
        startTransition(async () => {
            try {
                const result = await action.run()
                const res = (typeof result === "object" && result !== null ? result : {}) as { ok?: unknown; formError?: unknown }
                const failed = res.ok === false || (res.ok === undefined && Boolean(res.formError))
                if (failed) {
                    toast.error(typeof res.formError === "string" && res.formError ? res.formError : "Something went wrong")
                } else {
                    toast.success(action.successMessage ?? `${action.label} done`)
                }
            } catch {
                toast.error("Something went wrong")
            }
            router.refresh()
        })
    }

    const confirmDelete = () => {
        if (!onDelete) return
        setDeleteError(null)
        startTransition(async () => {
            try {
                const result = await onDelete(id)
                if (result.ok) {
                    setConfirmOpen(false)
                    toast.success(`${label} deleted`)
                    router.refresh()
                } else {
                    setDeleteError(result.formError ?? "Could not delete. Please try again.")
                }
            } catch {
                setDeleteError("Could not delete. Please try again.")
            }
        })
    }

    return (
        <div className="flex justify-center">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${label}`}
                        disabled={pending}
                        className="dark:hover:bg-white/10"
                    >
                        {pending ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuItem onSelect={onEdit} className="cursor-pointer">
                        <Pencil />
                        Edit
                    </DropdownMenuItem>
                    {extraActions?.map((action) => (
                        <DropdownMenuItem key={action.label} onSelect={() => onExtra(action)} className="cursor-pointer">
                            {action.icon}
                            {action.label}
                        </DropdownMenuItem>
                    ))}
                    {(toggleActive || onDelete) && <DropdownMenuSeparator />}
                    {toggleActive && (
                        <DropdownMenuItem
                            variant={isActive ? "destructive" : "default"}
                            onSelect={onToggle}
                            className="cursor-pointer"
                        >
                            {isActive ? <EyeOff /> : <Eye />}
                            {isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                    )}
                    {onDelete && (
                        <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => {
                                setDeleteError(null)
                                setConfirmOpen(true)
                            }}
                            className="cursor-pointer"
                        >
                            <Trash2 />
                            Delete
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            {onDelete && (
                <AlertDialog open={confirmOpen} onOpenChange={(next) => !pending && setConfirmOpen(next)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Delete {label}?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This permanently removes it and cannot be undone.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        {deleteError && (
                            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                                {deleteError}
                            </p>
                        )}
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                                disabled={pending}
                                onClick={(e) => {
                                    e.preventDefault()
                                    confirmDelete()
                                }}
                            >
                                {pending && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
                                {pending ? "Deleting" : "Delete"}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </div>
    )
}

export default RowActions
