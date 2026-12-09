"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import type { WorkExperience } from "@/db/validation"
import { removeWorkExperience, toggleWorkExperienceActive } from "@/app/admin/(dashboard)/work/actions"
import DataTable from "./DataTable"
import FormModal from "./FormModal"
import RowActions from "./RowActions"
import StatusBadge from "./StatusBadge"
import WorkForm from "./WorkForm"
import { SafeImage } from "./ui"

type ModalState = null | { mode: "create" } | { mode: "edit"; row: WorkExperience }

const buildColumns = (onEdit: (row: WorkExperience) => void): ColumnDef<WorkExperience>[] => [
    {
        id: "logo",
        header: "Logo",
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => (
            <SafeImage src={row.original.logo} alt={`${row.original.company} logo`} className="size-8 rounded object-contain" />
        ),
    },
    {
        accessorKey: "role",
        header: "Role",
        cell: ({ row }) => <span className="font-medium">{row.original.role}</span>,
    },
    { accessorKey: "company", header: "Company" },
    { accessorKey: "started_at", header: "Started", enableGlobalFilter: false },
    {
        accessorKey: "ended_at",
        header: "Ended",
        enableGlobalFilter: false,
        cell: ({ row }) => row.original.ended_at ?? "Present",
    },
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
                label={`${row.original.role} at ${row.original.company}`}
                onEdit={() => onEdit(row.original)}
                isActive={row.original.is_active}
                toggleActive={toggleWorkExperienceActive}
                onDelete={removeWorkExperience}
            />
        ),
    },
]

const WorkTable = ({ data }: { data: WorkExperience[] }) => {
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
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Work Experience</h1>
                <button type="button" className="btn btn-neutral btn-sm" onClick={openCreate}>
                    New work experience
                </button>
            </div>
            <DataTable
                columns={columns}
                data={data}
                searchPlaceholder="Search work experience…"
                emptyMessage="No work experience yet."
            />
            <FormModal
                open={open}
                onOpenChange={(open) => !open && close()}
                title={row ? "Edit work experience" : "New work experience"}
            >
                {modal && (
                    <WorkForm
                        key={opens}
                        id={row?.id ?? null}
                        initial={
                            row
                                ? {
                                      role: row.role,
                                      company: row.company,
                                      logo: row.logo,
                                      started_at: row.started_at,
                                      ended_at: row.ended_at ?? "",
                                      current: row.ended_at === null,
                                      is_active: row.is_active,
                                  }
                                : undefined
                        }
                        onSuccess={() => {
                            toast.success(row ? "Work entry updated" : "Work entry created")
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

export default WorkTable
