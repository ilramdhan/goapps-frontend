"use client"

// Shared chrome for the three KYP master tabs: toolbar (search, status filter, add), table, pagination.
// Filters live in local state (not the URL) because the tabs share one page.

import { useState } from "react"
import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DebouncedSearchInput } from "@/components/common"
import { DataTable, DataTablePagination, type ColumnDef, type RowAction } from "@/components/shared"
import {
  ActiveFilter,
  KYP_ACTIVE_FILTER_OPTIONS,
  KYP_MAX_CODE_LEN,
  KYP_MAX_NAME_LEN,
  KYP_MAX_SORT_ORDER,
  normalizeKypCode,
  type KypMasterFormValues,
  type ListKypMasterParams,
} from "@/types/finance/kyp-master"

export interface KypShellFilters extends ListKypMasterParams {
  page: number
  pageSize: number
  search: string
  activeFilter: ActiveFilter
}

export const DEFAULT_KYP_FILTERS: KypShellFilters = {
  page: 1,
  pageSize: 10,
  search: "",
  activeFilter: ActiveFilter.ACTIVE_FILTER_UNSPECIFIED,
  sortBy: "sort_order",
  sortOrder: "asc",
}

export function useKypFilters() {
  return useState<KypShellFilters>({ ...DEFAULT_KYP_FILTERS })
}

interface Pagination {
  currentPage?: number
  pageSize?: number
  totalItems?: number
  totalPages?: number
}

interface KypMasterShellProps<T> {
  tableId: string
  keyField: keyof T & string
  filters: KypShellFilters
  onFiltersChange: (f: KypShellFilters) => void
  columns: ColumnDef<T>[]
  actions: RowAction<T>[]
  data: T[]
  pagination?: Pagination
  isLoading: boolean
  error?: unknown
  emptyMessage: string
  addLabel: string
  /** Undefined hides the add button (no create permission). */
  onAdd?: () => void
}

export function KypMasterShell<T>({
  tableId, keyField, filters, onFiltersChange, columns, actions, data, pagination, isLoading, error, emptyMessage, addLabel, onAdd,
}: KypMasterShellProps<T>) {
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
            {KYP_ACTIVE_FILTER_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {onAdd && (
          <Button size="sm" className="ml-auto" onClick={onAdd}>
            <Plus className="mr-2 h-4 w-4" /> {addLabel}
          </Button>
        )}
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

interface KypMasterFieldsProps {
  idPrefix: string
  values: KypMasterFormValues
  onChange: (v: KypMasterFormValues) => void
  isCreate: boolean
}

/** Code (immutable after creation), name, display order and (on edit) the active switch. */
export function KypMasterFields({ idPrefix, values, onChange, isCreate }: KypMasterFieldsProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-code`}>Code</Label>
        <Input
          id={`${idPrefix}-code`}
          value={values.code}
          disabled={!isCreate}
          maxLength={KYP_MAX_CODE_LEN}
          className="font-mono uppercase"
          placeholder="e.g. SUPERBA HEATSET"
          onChange={(e) => onChange({ ...values, code: normalizeKypCode(e.target.value) })}
        />
        {isCreate && (
          <p className="text-xs text-muted-foreground">
            Upper-case, starts with a letter (A-Z, 0-9, space, _ and -). Cannot be changed after creation.
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-name`}>Name</Label>
        <Input
          id={`${idPrefix}-name`}
          value={values.name}
          maxLength={KYP_MAX_NAME_LEN}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-sort`}>Display order</Label>
        <Input
          id={`${idPrefix}-sort`}
          type="number"
          min={0}
          max={KYP_MAX_SORT_ORDER}
          value={values.sortOrder}
          onChange={(e) => onChange({ ...values, sortOrder: e.target.value })}
        />
      </div>
      {!isCreate && (
        <div className="flex items-center justify-between rounded-lg border p-3">
          <Label htmlFor={`${idPrefix}-active`}>Active</Label>
          <Switch
            id={`${idPrefix}-active`}
            checked={values.isActive}
            onCheckedChange={(isActive) => onChange({ ...values, isActive })}
          />
        </div>
      )}
    </div>
  )
}
