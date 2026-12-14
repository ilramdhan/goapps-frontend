"use client"

// Shared chrome for the four master tabs: toolbar (search, status filter, export/import/add), table, pagination.
// ponytail: filters live in local state (not the URL) because four tabs share one page; move to useUrlState per tab if deep links are needed.

import { useState, type ReactNode } from "react"
import { Download, Plus, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DebouncedSearchInput } from "@/components/common"
import { DataTable, DataTablePagination, type ColumnDef, type RowAction } from "@/components/shared"
import { ACTIVE_FILTER_OPTIONS, ActiveFilter } from "@/types/finance/tqm-sample-master"

export interface ShellFilters {
  page: number
  pageSize: number
  search: string
  activeFilter: ActiveFilter
}

export const DEFAULT_SHELL_FILTERS: ShellFilters = {
  page: 1,
  pageSize: 10,
  search: "",
  activeFilter: ActiveFilter.ACTIVE_FILTER_UNSPECIFIED,
}

interface Pagination {
  currentPage?: number
  pageSize?: number
  totalItems?: number
  totalPages?: number
}

interface MasterTabShellProps<T, F extends ShellFilters> {
  tableId: string
  keyField: keyof T & string
  filters: F
  onFiltersChange: (f: F) => void
  extraFilters?: ReactNode
  columns: ColumnDef<T>[]
  actions: RowAction<T>[]
  data: T[]
  pagination?: Pagination
  isLoading: boolean
  error?: unknown
  emptyMessage: string
  onAdd?: () => void
  addLabel: string
  onExport?: () => void
  onImport?: () => void
  exportPending?: boolean
}

export function MasterTabShell<T, F extends ShellFilters>({
  tableId, keyField, filters, onFiltersChange, extraFilters, columns, actions, data, pagination, isLoading, error,
  emptyMessage, onAdd, addLabel, onExport, onImport, exportPending,
}: MasterTabShellProps<T, F>) {
  const totalItems = Number(pagination?.totalItems ?? 0)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <DebouncedSearchInput
          value={filters.search}
          onValueChange={(search) => onFiltersChange({ ...filters, search, page: 1 })}
          placeholder="Search by code or name..."
          debounceMs={300}
          containerClassName="flex-1 sm:max-w-sm"
        />
        <Select
          value={String(filters.activeFilter)}
          onValueChange={(v) => onFiltersChange({ ...filters, activeFilter: Number(v) as ActiveFilter, page: 1 })}
        >
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            {ACTIVE_FILTER_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {extraFilters}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {onExport && (
            <Button variant="outline" size="sm" onClick={onExport} disabled={exportPending}>
              <Download className="mr-2 h-4 w-4" /> Export
            </Button>
          )}
          {onImport && (
            <Button variant="outline" size="sm" onClick={onImport}>
              <Upload className="mr-2 h-4 w-4" /> Import
            </Button>
          )}
          {onAdd && (
            <Button size="sm" onClick={onAdd}>
              <Plus className="mr-2 h-4 w-4" /> {addLabel}
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
          {error instanceof Error ? error.message : "Failed to load data"}
        </div>
      ) : null}

      <DataTable
        tableId={tableId}
        data={data}
        columns={columns}
        keyField={keyField}
        actions={actions}
        isLoading={isLoading}
        emptyMessage={emptyMessage}
      />

      {totalItems > 0 && (
        <DataTablePagination
          currentPage={pagination?.currentPage ?? 1}
          pageSize={pagination?.pageSize ?? 10}
          totalItems={totalItems}
          totalPages={pagination?.totalPages ?? 0}
          onPageChange={(page) => onFiltersChange({ ...filters, page })}
          onPageSizeChange={(pageSize) => onFiltersChange({ ...filters, pageSize, page: 1 })}
        />
      )}
    </div>
  )
}

/** Tiny helper so each tab can keep its filters in one line. */
export function useShellFilters<F extends ShellFilters>(initial: F) {
  return useState<F>(initial)
}
