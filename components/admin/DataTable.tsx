"use client"

import { useState } from "react"
import {
    type ColumnDef,
    type SortingState,
    flexRender,
    getCoreRowModel,
    getFilteredRowModel,
    getPaginationRowModel,
    getSortedRowModel,
    useReactTable,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type DataTableProps<TData> = {
    columns: ColumnDef<TData>[]
    data: TData[]
    searchPlaceholder?: string
    emptyMessage?: string
    pageSize?: number
}

/** Client-side table: global search, sortable headers, pagination. */
const DataTable = <TData,>({
    columns,
    data,
    searchPlaceholder = "Search…",
    emptyMessage = "No results.",
    pageSize = 10,
}: DataTableProps<TData>) => {
    const [sorting, setSorting] = useState<SortingState>([])
    const [globalFilter, setGlobalFilter] = useState("")

    // eslint-disable-next-line react-hooks/incompatible-library
    const table = useReactTable({
        data,
        columns,
        state: { sorting, globalFilter },
        onSortingChange: setSorting,
        onGlobalFilterChange: setGlobalFilter,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize } },
    })

    const filteredCount = table.getFilteredRowModel().rows.length
    const { pageIndex } = table.getState().pagination
    const pageCount = Math.max(table.getPageCount(), 1)

    return (
        <div className="flex flex-col gap-3">
            <div className="relative max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-gray-400" />
                <Input
                    value={globalFilter}
                    onChange={(e) => {
                        setGlobalFilter(e.target.value)
                        table.setPageIndex(0)
                    }}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="bg-white pl-8 text-gray-900 dark:bg-[#232323] dark:text-gray-100"
                />
            </div>

            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-[#232323]">
                <Table className="text-gray-900 dark:text-gray-100">
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id} className="border-gray-200 hover:bg-transparent dark:border-gray-700">
                                {headerGroup.headers.map((header) => {
                                    const canSort = header.column.getCanSort()
                                    const sorted = header.column.getIsSorted()
                                    const content = header.isPlaceholder
                                        ? null
                                        : flexRender(header.column.columnDef.header, header.getContext())
                                    return (
                                        <TableHead
                                            key={header.id}
                                            className="px-4 text-gray-700 dark:text-gray-300"
                                            aria-sort={
                                                sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
                                            }
                                        >
                                            {canSort ? (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="-ml-2.5 dark:hover:bg-white/10"
                                                    onClick={header.column.getToggleSortingHandler()}
                                                >
                                                    {content}
                                                    {sorted === "asc" ? (
                                                        <ArrowUp />
                                                    ) : sorted === "desc" ? (
                                                        <ArrowDown />
                                                    ) : (
                                                        <ArrowUpDown className="opacity-50" />
                                                    )}
                                                </Button>
                                            ) : (
                                                content
                                            )}
                                        </TableHead>
                                    )
                                })}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {table.getRowModel().rows.length ? (
                            table.getRowModel().rows.map((row) => (
                                <TableRow
                                    key={row.id}
                                    className="border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/5"
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell key={cell.id} className="px-4">
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        ) : (
                            <TableRow className="hover:bg-transparent">
                                <TableCell
                                    colSpan={columns.length}
                                    className="h-24 text-center text-gray-600 dark:text-gray-400"
                                >
                                    {globalFilter ? "No matching results." : emptyMessage}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex items-center justify-between gap-2 text-sm text-gray-600 dark:text-gray-400">
                <span>
                    {filteredCount} {filteredCount === 1 ? "row" : "rows"}
                </span>
                <div className="flex items-center gap-2">
                    <span>
                        Page {pageIndex + 1} of {pageCount}
                    </span>
                    <Button
                        variant="outline"
                        size="icon-sm"
                        onClick={() => table.previousPage()}
                        disabled={!table.getCanPreviousPage()}
                        aria-label="Previous page"
                    >
                        <ChevronLeft />
                    </Button>
                    <Button
                        variant="outline"
                        size="icon-sm"
                        onClick={() => table.nextPage()}
                        disabled={!table.getCanNextPage()}
                        aria-label="Next page"
                    >
                        <ChevronRight />
                    </Button>
                </div>
            </div>
        </div>
    )
}

export default DataTable
