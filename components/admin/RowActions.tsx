"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, MoreHorizontal, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type RowActionsProps = {
    id: number
    label: string
    editHref: string
    isActive: boolean
    toggleActive: (formData: FormData) => Promise<void>
}

/** "⋯" menu for an admin table row: Edit, and Activate/Deactivate through a server action. */
const RowActions = ({ id, label, editHref, isActive, toggleActive }: RowActionsProps) => {
    const router = useRouter()
    const [pending, startTransition] = useTransition()

    const onToggle = () => {
        const formData = new FormData()
        formData.set("id", String(id))
        formData.set("active", String(!isActive))
        startTransition(async () => {
            await toggleActive(formData)
            router.refresh()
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
                <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                    <DropdownMenuItem asChild className="cursor-pointer">
                        <Link href={editHref}>
                            <Pencil />
                            Edit
                        </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant={isActive ? "destructive" : "default"}
                        onSelect={onToggle}
                        className="cursor-pointer"
                    >
                        {isActive ? <EyeOff /> : <Eye />}
                        {isActive ? "Deactivate" : "Activate"}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )
}

export default RowActions
