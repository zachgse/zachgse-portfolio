"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import type { Expertise } from "@/db/validation"
import { removeExpertise, toggleExpertiseActive } from "@/app/admin/(dashboard)/expertise/actions"
import DataTable from "./DataTable"
import ExpertiseForm from "./ExpertiseForm"
import FormModal from "./FormModal"
import RowActions from "./RowActions"
import StatusBadge from "./StatusBadge"

type ModalState = null | { mode: "create" } | { mode: "edit"; row: Expertise }

const buildColumns = (onEdit: (row: Expertise) => void): ColumnDef<Expertise>[] => [
    {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
    },
    {
        accessorKey: "description",
        header: "Description",
        enableSorting: false,
        cell: ({ row }) => (
            <span className="line-clamp-2 max-w-md text-gray-700 dark:text-gray-300">{row.original.description}</span>
        ),
    },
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
                label={row.original.title}
                onEdit={() => onEdit(row.original)}
                isActive={row.original.is_active}
                toggleActive={toggleExpertiseActive}
                onDelete={removeExpertise}
            />
        ),
    },
]

const ExpertiseTable = ({ data }: { data: Expertise[] }) => {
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
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Expertise</h1>
                <button type="button" className="btn btn-neutral btn-sm" onClick={openCreate}>
                    New expertise
                </button>
            </div>
            <DataTable columns={columns} data={data} searchPlaceholder="Search expertise…" emptyMessage="No expertise yet." />
            <FormModal open={open} onOpenChange={(open) => !open && close()} title={row ? "Edit expertise" : "New expertise"}>
                {modal && (
                    <ExpertiseForm
                        key={opens}
                        id={row?.id ?? null}
                        initial={
                            row
                                ? {
                                      title: row.title,
                                      description: row.description,
                                      sort_order: row.sort_order,
                                      is_active: row.is_active,
                                  }
                                : undefined
                        }
                        onSuccess={() => {
                            toast.success(row ? "Expertise updated" : "Expertise created")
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

export default ExpertiseTable
