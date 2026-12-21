"use client"

// KYP list: filters (search, classification, status of the newest revision, customer) + table.

import Link from "next/link"
import { Eye } from "lucide-react"

import { Label } from "@/components/ui/label"
import { DebouncedSearchInput, StatusBadge } from "@/components/common"
import { DataTable, type ColumnDef, type RowAction } from "@/components/shared"
import { KypSelect } from "./kyp-fields"
import { KYP_STATUS_OPTIONS, kypStatusCode, type Kyp, type ListKypsParams } from "@/types/finance/kyp"
import type { KypClassification } from "@/types/generated/finance/v1/kyp_master"

export function KypFilters({ filters, onChange, classifications }: {
  filters: ListKypsParams
  onChange: (p: Partial<ListKypsParams>) => void
  classifications: KypClassification[]
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <DebouncedSearchInput value={filters.search || ""} onValueChange={(search) => onChange({ search, page: 1 })}
        placeholder="Search name or product description..." debounceMs={300} containerClassName="flex-1 sm:max-w-sm" />
      <div className="w-[180px] space-y-1">
        <Label htmlFor="kyp-f-class" className="text-xs">Classification</Label>
        <KypSelect id="kyp-f-class" value={filters.classificationCode || ""} placeholder="All"
          options={classifications.map((c) => ({ value: c.code, label: c.name }))}
          onValueChange={(classificationCode) => onChange({ classificationCode, page: 1 })} />
      </div>
      <div className="w-[150px] space-y-1">
        <Label htmlFor="kyp-f-status" className="text-xs">Status (latest)</Label>
        <KypSelect id="kyp-f-status" value={filters.status ? String(filters.status) : ""} placeholder="All"
          options={KYP_STATUS_OPTIONS.map((o) => ({ value: String(o.value), label: o.label }))}
          onValueChange={(v) => onChange({ status: Number(v) || 0, page: 1 })} />
      </div>
      <div className="w-[200px] space-y-1">
        <Label htmlFor="kyp-f-customer" className="text-xs">Customer</Label>
        <DebouncedSearchInput id="kyp-f-customer" value={filters.customer || ""} placeholder="Code or name" showIcon={false}
          debounceMs={300} onValueChange={(customer) => onChange({ customer, page: 1 })} />
      </div>
    </div>
  )
}

export function KypTable({ data, isLoading, onOpen, sortBy, sortOrder, onSort }: {
  data: Kyp[]
  isLoading: boolean
  onOpen: (k: Kyp) => void
  sortBy?: string
  sortOrder?: "asc" | "desc"
  onSort: (key: string) => void
}) {
  const columns: ColumnDef<Kyp>[] = [
    {
      id: "name", header: "Name", width: "w-[160px]", sortKey: "name",
      cell: (k) => <Link href={`/finance/kyp/${k.kypId}`} className="font-mono font-medium underline-offset-2 hover:underline">{k.name}</Link>,
    },
    { id: "productDescription", header: "Product description", cell: (k) => k.productDescription || "-" },
    { id: "classification", header: "Classification", width: "w-[150px]", sortKey: "classification", hideOnMobile: true, cell: (k) => k.classificationName || k.classificationCode || "-" },
    { id: "customer", header: "Customer", width: "w-[160px]", sortKey: "customer", hideOnMobile: true, cell: (k) => k.customerName || "-" },
    { id: "rev", header: "Rev", width: "w-[60px]", cell: (k) => k.latestRevNo },
    { id: "status", header: "Status", width: "w-[120px]", sortKey: "status", cell: (k) => <StatusBadge status={kypStatusCode(k.latestStatus)} type="kyp" size="sm" /> },
    {
      id: "updatedAt", header: "Updated", width: "w-[120px]", sortKey: "updated_at", hideOnMobile: true,
      cell: (k) => {
        const t = k.audit?.updatedAt || k.audit?.createdAt
        return t ? new Date(t).toLocaleDateString() : "-"
      },
    },
  ]
  const actions: RowAction<Kyp>[] = [{ id: "open", label: "Open", icon: <Eye className="h-4 w-4" />, onClick: onOpen }]
  return (
    <DataTable tableId="kyp-documents" data={data} columns={columns} keyField="kypId" actions={actions} isLoading={isLoading}
      sortBy={sortBy} sortOrder={sortOrder} onSort={onSort} emptyMessage="No KYP found" emptyDescription="Try adjusting your filters or create a new KYP." />
  )
}
