"use client"

import Link from "next/link"
import { Eye } from "lucide-react"

import { StatusBadge } from "@/components/common"
import { DataTable, type ColumnDef, type RowAction } from "@/components/shared"
import { statusCode, typeLabel, type TqmSampleRequest } from "@/types/finance/tqm-sample-request"

export function RequestTable({ data, isLoading, onOpen, sortBy, sortOrder, onSort }: {
  data: TqmSampleRequest[]; isLoading: boolean; onOpen: (r: TqmSampleRequest) => void
  sortBy?: string; sortOrder?: "asc" | "desc"; onSort: (key: string) => void
}) {
  const columns: ColumnDef<TqmSampleRequest>[] = [
    {
      id: "requestNo", header: "Number", width: "w-[160px]", sortKey: "request_no",
      cell: (r) => (
        <Link href={`/tqm/sample/requests/${r.requestId}`} className="font-mono font-medium underline-offset-2 hover:underline">
          {r.requestNo || `Draft #${r.requestId}`}
        </Link>
      ),
    },
    { id: "type", header: "Type", width: "w-[90px]", sortKey: "type", cell: (r) => typeLabel(r.type) },
    {
      id: "customer", header: "Customer", sortKey: "customer",
      cell: (r) => <>{r.customerName}{r.isProspect && <span className="ml-1 text-xs text-muted-foreground">(prospect)</span>}</>,
    },
    { id: "status", header: "Status", width: "w-[120px]", sortKey: "status", cell: (r) => <StatusBadge status={statusCode(r.status)} size="sm" /> },
    { id: "revision", header: "Rev", width: "w-[60px]", hideOnMobile: true, cell: (r) => r.revision },
    { id: "requesterName", header: "Requester", width: "w-[160px]", hideOnMobile: true, cell: (r) => r.requesterName || r.requester },
    { id: "createdAt", header: "Created", width: "w-[130px]", hideOnMobile: true, sortKey: "created_at", cell: (r) => (r.audit?.createdAt ? new Date(r.audit.createdAt).toLocaleDateString() : "-") },
  ]
  const actions: RowAction<TqmSampleRequest>[] = [{ id: "open", label: "Open", icon: <Eye className="h-4 w-4" />, onClick: onOpen }]
  return (
    <DataTable tableId="tqm-sample-requests" data={data} columns={columns} keyField="requestId" actions={actions} isLoading={isLoading}
      sortBy={sortBy} sortOrder={sortOrder} onSort={onSort} emptyMessage="No requests found" emptyDescription="Try adjusting your filters." />
  )
}
