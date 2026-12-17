"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, Loader2 } from "lucide-react"

import { DebouncedSearchInput, StatusBadge } from "@/components/common"
import { PageHeader } from "@/components/common/page-header"
import { DataTable, DataTablePagination, type ColumnDef, type RowAction } from "@/components/shared"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useTqmSampleLabTrials } from "@/hooks/finance/use-tqm-sample-lab"
import { useUrlState } from "@/lib/hooks"
import {
  isInternalTrial, trialStatusCode, TRIAL_STATUS_OPTIONS, type ListTqmSampleLabTrialsParams, type TqmSampleLabTrial,
} from "@/types/finance/tqm-sample-lab"

const defaults: ListTqmSampleLabTrialsParams = { page: 1, pageSize: 10, status: 0, search: "" }

function Content() {
  const router = useRouter()
  const [filters, setFilters] = useUrlState<ListTqmSampleLabTrialsParams>({ defaultValues: defaults })
  const { data, isLoading, isError, error } = useTqmSampleLabTrials(filters)
  const total = Number(data?.pagination?.totalItems ?? 0)
  const patch = (p: Partial<ListTqmSampleLabTrialsParams>) => setFilters((f) => ({ ...f, ...p }))
  const open = (t: TqmSampleLabTrial) => router.push(`/tqm/sample/requests/${t.requestId}`)

  const columns: ColumnDef<TqmSampleLabTrial>[] = [
    { id: "trialNo", header: "No trial", width: "w-[150px]", cell: (t) => <span className="font-mono font-medium">{t.trialNo || `#${t.trialId}`}</span> },
    {
      id: "requestNo", header: "Request", width: "w-[160px]",
      cell: (t) => <Link href={`/tqm/sample/requests/${t.requestId}`} className="font-mono underline-offset-2 hover:underline">{t.requestNo || `#${t.requestId}`}</Link>,
    },
    // supplier.is_active is not loaded for trials: show name + internal/external only
    { id: "supplier", header: "Supplier", cell: (t) => <>{t.supplier?.name ?? "-"}{t.supplier && <span className="ml-1 text-xs text-muted-foreground">({isInternalTrial(t) ? "internal" : "eksternal"})</span>}</> },
    { id: "status", header: "Status", width: "w-[120px]", cell: (t) => <StatusBadge status={trialStatusCode(t.status)} size="sm" /> },
    { id: "poy", header: "POY (kg)", width: "w-[110px]", hideOnMobile: true, cell: (t) => t.poyKg || "-" },
    { id: "sentAt", header: "Dikirim", width: "w-[130px]", hideOnMobile: true, cell: (t) => (t.sentAt ? new Date(t.sentAt).toLocaleDateString() : "-") },
  ]
  const actions: RowAction<TqmSampleLabTrial>[] = [{ id: "open", label: "Buka request", icon: <Eye className="h-4 w-4" />, onClick: open }]

  return (
    <div className="space-y-6">
      <PageHeader title="Lab Trial" subtitle="Daftar trial lab TQM Sample. User LAB hanya melihat trial supplier internal." />
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Trial</CardTitle>
          <CardDescription>{isLoading ? "Memuat..." : `${total} trial`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <DebouncedSearchInput value={filters.search || ""} onValueChange={(search) => patch({ search, page: 1 })}
              placeholder="Cari no trial, request, supplier..." debounceMs={300} containerClassName="flex-1 sm:max-w-sm" />
            <div className="space-y-1">
              <Label htmlFor="lt-status" className="text-xs">Status</Label>
              <Select value={String(filters.status || 0)} onValueChange={(v) => patch({ status: Number(v), page: 1 })}>
                <SelectTrigger id="lt-status" className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Semua</SelectItem>
                  {TRIAL_STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {isError && (
            <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {error instanceof Error ? error.message : "Gagal memuat trial"}
            </div>
          )}
          <DataTable tableId="tqm-sample-lab-trials" data={data?.data ?? []} columns={columns} keyField="trialId" actions={actions} isLoading={isLoading}
            emptyMessage="Belum ada trial" emptyDescription="Coba ubah filter." />
          {total > 0 && (
            <DataTablePagination currentPage={data?.pagination?.currentPage ?? 1} pageSize={data?.pagination?.pageSize ?? 10}
              totalItems={total} totalPages={data?.pagination?.totalPages ?? 0}
              onPageChange={(page) => patch({ page })} onPageSizeChange={(pageSize) => patch({ pageSize, page: 1 })} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function LabTrialsPageClient() {
  return (
    <Suspense fallback={<div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
      <Content />
    </Suspense>
  )
}
