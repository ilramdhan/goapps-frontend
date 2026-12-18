"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, Loader2, Truck } from "lucide-react"

import { DebouncedSearchInput, StatusBadge } from "@/components/common"
import { PageHeader } from "@/components/common/page-header"
import { DataTable, DataTablePagination, type ColumnDef, type RowAction } from "@/components/shared"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DespatchDialog } from "@/components/tqm/sample/request/despatch-dialog"
import { useTqmSampleShipments, type ListShipmentsParams } from "@/hooks/finance/use-tqm-sample-shipment"
import { useUrlState } from "@/lib/hooks"
import { usePermissionContext } from "@/providers/permission-provider"
import { useTqmSampleLookupLabel } from "@/hooks/finance/use-tqm-sample-master"
import { shipmentNoOf, shipmentStatusCode, TqmSampleShipmentStatus, type TqmSampleShipment } from "@/types/finance/tqm-sample-shipment"

const READY = TqmSampleShipmentStatus.TQM_SAMPLE_SHIPMENT_STATUS_READY as number
const DESPATCHED = TqmSampleShipmentStatus.TQM_SAMPLE_SHIPMENT_STATUS_DESPATCHED as number
const defaults: ListShipmentsParams = { page: 1, pageSize: 10, status: READY, search: "" }

function Content() {
  const router = useRouter()
  const { hasPermission } = usePermissionContext()
  const canDespatch = hasPermission("finance.tqmsample.shipment.send")
  const [filters, setFilters] = useUrlState<ListShipmentsParams>({ defaultValues: defaults })
  const { data, isLoading, isError, error } = useTqmSampleShipments(filters)
  const [target, setTarget] = useState<TqmSampleShipment | null>(null)
  const subjectLabel = useTqmSampleLookupLabel("SEND_SUBJECT")
  const courierLabel = useTqmSampleLookupLabel("COURIER")
  const total = Number(data?.pagination?.totalItems ?? 0)
  const patch = (p: Partial<ListShipmentsParams>) => setFilters((f) => ({ ...f, ...p }))

  const columns: ColumnDef<TqmSampleShipment>[] = [
    { id: "shipmentNo", header: "No pengiriman", width: "w-[160px]", cell: (s) => <span className="font-mono font-medium">{shipmentNoOf(s) || "-"}</span> },
    {
      id: "requestNo", header: "Request", width: "w-[160px]",
      cell: (s) => <Link href={`/tqm/sample/requests/${s.requestId}`} className="font-mono underline-offset-2 hover:underline">{s.requestNo || `#${s.requestId}`}</Link>,
    },
    { id: "customer", header: "Customer", cell: (s) => s.customerName || "-" },
    { id: "subject", header: "Subject", hideOnMobile: true, cell: (s) => subjectLabel(s.subject) || "-" },
    { id: "status", header: "Status", width: "w-[120px]", cell: (s) => <StatusBadge status={shipmentStatusCode(s.status)} size="sm" /> },
    { id: "courier", header: "Kurir", width: "w-[110px]", hideOnMobile: true, cell: (s) => courierLabel(s.courier) || "-" },
    { id: "despatchDate", header: "Tgl despatch", width: "w-[120px]", hideOnMobile: true, cell: (s) => s.despatchDate || "-" },
  ]
  const actions: RowAction<TqmSampleShipment>[] = [
    { id: "despatch", label: "Despatch", icon: <Truck className="h-4 w-4" />, onClick: setTarget, hidden: (s) => !canDespatch || s.status !== READY },
    { id: "open", label: "Buka request", icon: <Eye className="h-4 w-4" />, onClick: (s) => router.push(`/tqm/sample/requests/${s.requestId}`) },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Pengiriman" subtitle="Antrian pengiriman TQM Sample siap despatch." />
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Pengiriman</CardTitle>
          <CardDescription>{isLoading ? "Memuat..." : `${total} pengiriman`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <DebouncedSearchInput value={filters.search || ""} onValueChange={(search) => patch({ search, page: 1 })}
              placeholder="Cari no pengiriman, request, customer..." debounceMs={300} containerClassName="flex-1 sm:max-w-sm" />
            <div className="space-y-1">
              <Label htmlFor="sh-status" className="text-xs">Status</Label>
              <Select value={String(filters.status || 0)} onValueChange={(v) => patch({ status: Number(v), page: 1 })}>
                <SelectTrigger id="sh-status" className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Semua</SelectItem>
                  <SelectItem value={String(READY)}>Siap kirim</SelectItem>
                  <SelectItem value={String(DESPATCHED)}>Sudah dikirim</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {isError && (
            <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {error instanceof Error ? error.message : "Gagal memuat pengiriman"}
            </div>
          )}
          <DataTable tableId="tqm-sample-shipments" data={data?.data ?? []} columns={columns} keyField="shipmentId" actions={actions} isLoading={isLoading}
            emptyMessage="Tidak ada pengiriman" emptyDescription="Coba ubah filter." />
          {total > 0 && (
            <DataTablePagination currentPage={data?.pagination?.currentPage ?? 1} pageSize={data?.pagination?.pageSize ?? 10}
              totalItems={total} totalPages={data?.pagination?.totalPages ?? 0}
              onPageChange={(page) => patch({ page })} onPageSizeChange={(pageSize) => patch({ pageSize, page: 1 })} />
          )}
        </CardContent>
      </Card>
      {target && <DespatchDialog shipment={target} open onOpenChange={(o) => !o && setTarget(null)} />}
    </div>
  )
}

export default function DespatchPageClient() {
  return (
    <Suspense fallback={<div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
      <Content />
    </Suspense>
  )
}
