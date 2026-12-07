"use client"

import type { ColumnDef } from "@tanstack/react-table"
import type { Certification } from "@/db/validation"
import { toggleCertificationActive } from "@/app/admin/(dashboard)/certifications/actions"
import DataTable from "./DataTable"
import RowActions from "./RowActions"
import StatusBadge from "./StatusBadge"

const columns: ColumnDef<Certification>[] = [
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
                editHref={`/admin/certifications/${row.original.id}`}
                isActive={row.original.is_active}
                toggleActive={toggleCertificationActive}
            />
        ),
    },
]

const CertificationsTable = ({ data }: { data: Certification[] }) => (
    <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Search certifications…"
        emptyMessage="No certifications yet."
    />
)

export default CertificationsTable
