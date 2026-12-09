"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import type { Certification } from "@/db/validation"
import { toggleCertificationActive } from "@/app/admin/(dashboard)/certifications/actions"
import CertificationForm from "./CertificationForm"
import DataTable from "./DataTable"
import FormModal from "./FormModal"
import RowActions from "./RowActions"
import StatusBadge from "./StatusBadge"

type ModalState = null | { mode: "create" } | { mode: "edit"; row: Certification }

const buildColumns = (onEdit: (row: Certification) => void): ColumnDef<Certification>[] => [
    {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => <span className="font-medium">{row.original.title}</span>,
    },
    { accessorKey: "issuer", header: "Issuer" },
    { accessorKey: "achieved_at", header: "Achieved" },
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
                toggleActive={toggleCertificationActive}
            />
        ),
    },
]

const CertificationsTable = ({ data }: { data: Certification[] }) => {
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
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Certifications</h1>
                <button type="button" className="btn btn-neutral btn-sm" onClick={openCreate}>
                    New certification
                </button>
            </div>
            <DataTable
                columns={columns}
                data={data}
                searchPlaceholder="Search certifications…"
                emptyMessage="No certifications yet."
            />
            <FormModal
                open={open}
                onOpenChange={(open) => !open && close()}
                title={row ? "Edit certification" : "New certification"}
            >
                {modal && (
                    <CertificationForm
                        key={opens}
                        id={row?.id ?? null}
                        initial={
                            row
                                ? {
                                      title: row.title,
                                      issuer: row.issuer,
                                      url: row.url,
                                      icon: row.icon,
                                      image: row.image,
                                      achieved_at: row.achieved_at,
                                      is_active: row.is_active,
                                  }
                                : undefined
                        }
                        onSuccess={() => {
                            toast.success(row ? "Certification updated" : "Certification created")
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

export default CertificationsTable
