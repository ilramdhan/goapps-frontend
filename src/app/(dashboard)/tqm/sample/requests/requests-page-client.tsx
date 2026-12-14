"use client"

import { Suspense } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/common/page-header"
import { DataTablePagination } from "@/components/shared"
import { RequestFilters } from "@/components/tqm/sample/request/request-filters"
import { RequestTable } from "@/components/tqm/sample/request/request-table"
import { useTqmSampleRequests } from "@/hooks/finance/use-tqm-sample-request"
import { useUrlState } from "@/lib/hooks"
import { usePermissionContext } from "@/providers/permission-provider"
import type { ListTqmSampleRequestsParams } from "@/types/finance/tqm-sample-request"

const defaults: ListTqmSampleRequestsParams = { page: 1, pageSize: 10, search: "", type: 0, status: 0, dateFrom: "", dateTo: "", sortBy: "created_at", sortOrder: "desc" }

function Content() {
  const router = useRouter()
  const { hasPermission } = usePermissionContext()
  const canCreate = hasPermission("finance.tqmsample.request.create")
  const [filters, setFilters] = useUrlState<ListTqmSampleRequestsParams>({ defaultValues: defaults })
  const { data, isLoading, isError, error } = useTqmSampleRequests(filters)
  const total = Number(data?.pagination?.totalItems ?? 0)
  const patch = (p: Partial<ListTqmSampleRequestsParams>) => setFilters((f) => ({ ...f, ...p }))

  const onSort = (key: string) =>
    patch({ sortBy: key, sortOrder: filters.sortBy === key && filters.sortOrder === "asc" ? "desc" : "asc", page: 1 })

  return (
    <div className="space-y-6">
      <PageHeader title="TQM Sample Requests" subtitle="Color development and sample (advice) requests">
        {canCreate && (
          <>
            <Button asChild variant="outline"><Link href="/tqm/sample/requests/new?type=COLOR"><Plus className="mr-2 h-4 w-4" />New Color request</Link></Button>
            <Button asChild><Link href="/tqm/sample/requests/new?type=SAMPLE"><Plus className="mr-2 h-4 w-4" />New Sample request</Link></Button>
          </>
        )}
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Requests</CardTitle>
          <CardDescription>{isLoading ? "Loading..." : `${total} total requests`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RequestFilters filters={filters} onChange={patch} />
          {isError && (
            <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {error instanceof Error ? error.message : "Failed to load requests"}
            </div>
          )}
          <RequestTable data={data?.data ?? []} isLoading={isLoading} onOpen={(r) => router.push(`/tqm/sample/requests/${r.requestId}`)}
            sortBy={filters.sortBy} sortOrder={filters.sortOrder === "asc" ? "asc" : "desc"} onSort={onSort} />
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

export default function RequestsPageClient() {
  return (
    <Suspense fallback={<div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
      <Content />
    </Suspense>
  )
}
