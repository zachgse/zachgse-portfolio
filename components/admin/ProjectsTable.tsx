"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import type { ColumnDef } from "@tanstack/react-table"
import type { Project } from "@/db/validation"
import { toggleProjectActive } from "@/app/admin/(dashboard)/projects/actions"
import DataTable from "./DataTable"
import FormModal from "./FormModal"
import ProjectForm from "./ProjectForm"
import RowActions from "./RowActions"
import StatusBadge from "./StatusBadge"

type ModalState = null | { mode: "create" } | { mode: "edit"; row: Project }

const buildColumns = (onEdit: (row: Project) => void): ColumnDef<Project>[] => [
    {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
        accessorKey: "slug",
        header: "Slug",
        cell: ({ row }) => <span className="text-gray-600 dark:text-gray-400">{row.original.slug}</span>,
    },
    { accessorKey: "developed_at", header: "Developed" },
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
                toggleActive={toggleProjectActive}
            />
        ),
    },
]

const ProjectsTable = ({ data }: { data: Project[] }) => {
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
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Projects</h1>
                <button type="button" className="btn btn-neutral btn-sm" onClick={openCreate}>
                    New project
                </button>
            </div>
            <DataTable columns={columns} data={data} searchPlaceholder="Search projects…" emptyMessage="No projects yet." />
            <FormModal
                open={open}
                onOpenChange={(open) => !open && close()}
                title={row ? "Edit project" : "New project"}
            >
                {modal && (
                    <ProjectForm
                        key={opens}
                        id={row?.id ?? null}
                        initial={
                            row
                                ? {
                                      name: row.name,
                                      slug: row.slug,
                                      description: row.description,
                                      tags: row.tags.map(({ tag }) => ({ tag })),
                                      images: row.images.map(({ url }) => ({ url })),
                                      preview_url: row.preview_url ?? "",
                                      github_url: row.github_url ?? "",
                                      developed_at: row.developed_at,
                                      is_active: row.is_active,
                                  }
                                : undefined
                        }
                        onSuccess={() => {
                            toast.success(row ? "Project updated" : "Project created")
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

export default ProjectsTable
