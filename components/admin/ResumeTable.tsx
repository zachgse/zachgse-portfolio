"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import { CheckCircle2 } from "lucide-react"
import type { Resume } from "@/db/validation"
import { removeResume, setCurrentResumeAction } from "@/app/admin/(dashboard)/resume/actions"
import DataTable from "./DataTable"
import FormModal from "./FormModal"
import ResumeForm from "./ResumeForm"
import RowActions from "./RowActions"

type ModalState = null | { mode: "create" } | { mode: "edit"; row: Resume }

const formatUploaded = (iso: string) => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? iso : d.toISOString().slice(0, 10)
}

const buildColumns = (onEdit: (row: Resume) => void): ColumnDef<Resume>[] => [
    {
        accessorKey: "label",
        header: "Label",
        cell: ({ row }) => <span className="font-medium">{row.original.label}</span>,
    },
    {
        accessorKey: "file_url",
        header: "File",
        enableSorting: false,
        enableGlobalFilter: false,
        cell: ({ row }) => (
            <a
                href={row.original.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline dark:text-blue-400"
            >
                Open PDF
            </a>
        ),
    },
    {
        accessorKey: "is_active",
        header: "Status",
        enableGlobalFilter: false,
        cell: ({ row }) =>
            row.original.is_active ? (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/40 dark:text-green-300">
                    Current
                </span>
            ) : (
                <span className="text-xs text-gray-500 dark:text-gray-400">Old</span>
            ),
    },
    {
        accessorKey: "created_at",
        header: "Uploaded",
        enableGlobalFilter: false,
        cell: ({ row }) => formatUploaded(row.original.created_at),
    },
    {
        id: "actions",
        header: () => <div className="text-center">Actions</div>,
        enableSorting: false,
        cell: ({ row }) => (
            <RowActions
                id={row.original.id}
                label={row.original.label}
                onEdit={() => onEdit(row.original)}
                onDelete={removeResume}
                extraActions={
                    row.original.is_active
                        ? []
                        : [
                              {
                                  label: "Set as current",
                                  icon: <CheckCircle2 />,
                                  run: () => setCurrentResumeAction(row.original.id),
                                  successMessage: "Set as current resume",
                              },
                          ]
                }
            />
        ),
    },
]

const ResumeTable = ({ data }: { data: Resume[] }) => {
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
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Resume</h1>
                <button type="button" className="btn btn-neutral btn-sm" onClick={openCreate}>
                    New resume
                </button>
            </div>
            <DataTable
                columns={columns}
                data={data}
                searchPlaceholder="Search resumes…"
                emptyMessage="No resumes yet."
            />
            <FormModal open={open} onOpenChange={(open) => !open && close()} title={row ? "Edit resume" : "New resume"}>
                {modal && (
                    <ResumeForm
                        key={opens}
                        id={row?.id ?? null}
                        initial={row ? { label: row.label, file_url: row.file_url, is_active: row.is_active } : undefined}
                        onSuccess={() => {
                            toast.success(row ? "Resume updated" : "Resume uploaded")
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

export default ResumeTable
