"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import type { Skill } from "@/db/validation"
import { removeSkill, toggleSkillActive } from "@/app/admin/(dashboard)/skills/actions"
import DataTable from "./DataTable"
import FormModal from "./FormModal"
import RowActions from "./RowActions"
import SkillForm from "./SkillForm"
import StatusBadge from "./StatusBadge"
import { SafeImage } from "./ui"

type ModalState = null | { mode: "create" } | { mode: "edit"; row: Skill }

const buildColumns = (onEdit: (row: Skill) => void): ColumnDef<Skill>[] => [
    {
        id: "icon",
        header: "Icon",
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => (
            <SafeImage src={row.original.icon} alt={`${row.original.name} icon`} className="size-8 rounded object-contain" />
        ),
    },
    {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    { accessorKey: "row", header: "Row", enableGlobalFilter: false },
    { accessorKey: "sort_order", header: "Sort order", enableGlobalFilter: false },
    {
        accessorKey: "is_active",
        header: "Status",
        enableGlobalFilter: false,
        cell: ({ row }) => <StatusBadge active={row.original.is_active} />,
    },
    {
        id: "actions",
        header: () => <div className="text-center">Actions</div>,
        enableSorting: false,
        cell: ({ row }) => (
            <RowActions
                id={row.original.id}
                label={row.original.name}
                onEdit={() => onEdit(row.original)}
                isActive={row.original.is_active}
                toggleActive={toggleSkillActive}
                onDelete={removeSkill}
            />
        ),
    },
]

const SkillsTable = ({ data }: { data: Skill[] }) => {
    const router = useRouter()
    const [modal, setModal] = useState<ModalState>(null)
    const [open, setOpen] = useState(false)
    const [opens, setOpens] = useState(0)

    const openCreate = () => { setOpens((n) => n + 1); setModal({ mode: "create" }); setOpen(true) }
    // modal keeps its last value so the content stays stable during the close animation
    const close = () => setOpen(false)
    const columns = buildColumns((row) => {
        setOpens((n) => n + 1)
        setModal({ mode: "edit", row })
        setOpen(true)
    })

    const row = modal?.mode === "edit" ? modal.row : null

    return (
        <>
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Skills</h1>
                <button type="button" className="btn btn-neutral btn-sm" onClick={openCreate}>
                    New skill
                </button>
            </div>
            <DataTable columns={columns} data={data} searchPlaceholder="Search skills…" emptyMessage="No skills yet." />
            <FormModal open={open} onOpenChange={(open) => !open && close()} title={row ? "Edit skill" : "New skill"}>
                {modal && (
                    <SkillForm
                        key={opens}
                        id={row?.id ?? null}
                        initial={
                            row
                                ? {
                                      name: row.name,
                                      icon: row.icon,
                                      row: row.row === 2 ? 2 : 1,
                                      sort_order: row.sort_order,
                                      is_active: row.is_active,
                                  }
                                : undefined
                        }
                        onSuccess={() => {
                            toast.success(row ? "Skill updated" : "Skill created")
                            close()
                            router.refresh()
                        }}
                        onCancel={close}
                    />
                )}
            </FormModal>
        </>
    )
}

export default SkillsTable
