"use client"

import { Suspense, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Plus, ShieldAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState, PageHeader } from "@/components/common"
import { DataTablePagination } from "@/components/shared"
import { KypFilters, KypTable } from "@/components/finance/kyp/document/kyp-list"
import { CreateKypDialog } from "@/components/finance/kyp/document/kyp-dialogs"
import { useKyps } from "@/hooks/finance/use-kyp"
import { useKypClassifications } from "@/hooks/finance/use-kyp-master"
import { useUrlState } from "@/lib/hooks"
import { usePermissionContext } from "@/providers/permission-provider"
import { DEFAULT_KYP_LIST_PARAMS, type ListKypsParams } from "@/types/finance/kyp"

const SUBTITLE = "Know Your Product: process documents per product (materials, processes, parameters)"

function Content() {
  const router = useRouter()
  const { hasPermission } = usePermissionContext()
  const canCreate = hasPermission("finance.kyp.document.create")
  const [filters, setFilters] = useUrlState<ListKypsParams>({ defaultValues: DEFAULT_KYP_LIST_PARAMS })
  const { data, isLoading, isError, error } = useKyps(filters)
  const { data: cls } = useKypClassifications({ page: 1, pageSize: 100, sortBy: "sort_order", sortOrder: "asc" })
  const [createOpen, setCreateOpen] = useState(false)
  const total = Number(data?.pagination?.totalItems ?? 0)
  const patch = (p: Partial<ListKypsParams>) => setFilters((f) => ({ ...f, ...p }))
  const onSort = (key: string) =>
    patch({ sortBy: key, sortOrder: filters.sortBy === key && filters.sortOrder === "asc" ? "desc" : "asc", page: 1 })

  return (
    <div className="space-y-6">
      <PageHeader title="KYP" subtitle={SUBTITLE}>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />New KYP</Button>
        )}
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">KYP documents</CardTitle>
          <CardDescription>
            {isLoading ? "Loading..." : `${total} KYP. Status and columns show the newest revision (a released KYP with a newer draft is listed as Draft).`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <KypFilters filters={filters} onChange={patch} classifications={cls?.data ?? []} />
          {isError && (
            <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {error instanceof Error ? error.message : "Failed to load KYP"}
            </div>
          )}
          <KypTable data={data?.data ?? []} isLoading={isLoading} onOpen={(k) => router.push(`/finance/kyp/${k.kypId}`)}
            sortBy={filters.sortBy} sortOrder={filters.sortOrder === "asc" ? "asc" : "desc"} onSort={onSort} />
          {total > 0 && (
            <DataTablePagination currentPage={data?.pagination?.currentPage ?? 1} pageSize={data?.pagination?.pageSize ?? 10}
              totalItems={total} totalPages={data?.pagination?.totalPages ?? 0}
              onPageChange={(page) => patch({ page })} onPageSizeChange={(pageSize) => patch({ pageSize, page: 1 })} />
          )}
        </CardContent>
      </Card>
      <CreateKypDialog open={createOpen} onOpenChange={setCreateOpen}
        onCreated={(id) => { setCreateOpen(false); router.push(`/finance/kyp/${id}`) }} />
    </div>
  )
}

export default function KypPageClient() {
  const { hasPermission } = usePermissionContext()
  if (!hasPermission("finance.kyp.document.view")) {
    return (
      <div className="space-y-6">
        <PageHeader title="KYP" subtitle={SUBTITLE} />
        <EmptyState icon={ShieldAlert} title="Access denied" description="You do not have permission to view KYP documents." />
      </div>
    )
  }
  return (
    <Suspense fallback={<div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
      <Content />
    </Suspense>
  )
}
