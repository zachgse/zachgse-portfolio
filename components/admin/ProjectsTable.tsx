"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { Project } from "@/db/validation"
import { toggleProjectActive } from "@/app/admin/(dashboard)/projects/actions"
import DataTable from "./DataTable"
import RowActions from "./RowActions"
import StatusBadge from "./StatusBadge"

const columns: ColumnDef<Project>[] = [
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
                editHref={`/admin/projects/${row.original.id}`}
                isActive={row.original.is_active}
                toggleActive={toggleProjectActive}
            />
        ),
    },
]

const ProjectsTable = ({ data }: { data: Project[] }) => (
    <DataTable columns={columns} data={data} searchPlaceholder="Search projects…" emptyMessage="No projects yet." />
)

export default ProjectsTable
