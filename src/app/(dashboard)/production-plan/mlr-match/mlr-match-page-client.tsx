"use client"

import { Suspense, useState } from "react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader } from "@/components/common"
import { ConfirmDialog, DataTablePagination } from "@/components/shared"
import { MlrMatchFilters, MlrMatchTable, MlrPinDialog } from "@/components/ppc/mlr-match"

import { useMlrEntries, useUnpinMlrEntry } from "@/hooks/ppc/use-mlr-match"
import { useUrlState } from "@/lib/hooks"
import { usePermissionContext } from "@/providers/permission-provider"
import type { ListMlrEntriesParams, MlrEntry, MlrMatchSummary } from "@/types/ppc/mlr-match"
import { MLR_STATUS_TABS } from "@/types/ppc/mlr-match"

const defaultFilters: ListMlrEntriesParams = {
  page: 1,
  pageSize: 20,
  matchStatus: "",
  matchReason: "",
  area: "",
  month: "",
  search: "",
}

type Summary = { [K in keyof MlrMatchSummary]: number }

/** Count shown on a status tab; the "All" tab sums every bucket. */
function tabCount(summary: Summary | undefined, value: string): number | undefined {
  if (!summary) return undefined
  switch (value) {
    case "MATCHED":
      return summary.matched
    case "UNMATCHED":
      return summary.unmatched
    case "AMBIGUOUS":
      return summary.ambiguous
    case "PINNED":
      return summary.pinned
    default:
      return summary.matched + summary.unmatched + summary.ambiguous + summary.pinned + summary.notEvaluated
  }
}

function MlrMatchContent() {
  const [filters, setFilters] = useUrlState<ListMlrEntriesParams>({ defaultValues: defaultFilters })
  const [pinning, setPinning] = useState<MlrEntry | null>(null)
  const [unpinning, setUnpinning] = useState<MlrEntry | null>(null)

  const { hasPermission } = usePermissionContext()
  const canEdit = hasPermission("ppc.plan.mlrmatch.update")

  const { data, isLoading, isError, error } = useMlrEntries(filters)
  const unpin = useUnpinMlrEntry()

  const totalItems = data?.pagination?.totalItems ?? 0

  return (
    <div>
      <PageHeader
        title="MLR Match"
        subtitle="Running MLR entries and the plan item each one is linked to. Pin an entry to correct a wrong or missing match."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">MLR Entries</CardTitle>
          <CardDescription>{isLoading ? "Loading..." : `${totalItems} entries`}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={filters.matchStatus || "ALL"}
            onValueChange={(v) => setFilters((prev) => ({ ...prev, matchStatus: v === "ALL" ? "" : v, page: 1 }))}
          >
            <TabsList className="h-auto flex-wrap">
              {MLR_STATUS_TABS.map((t) => {
                const count = tabCount(data?.summary, t.value)
                return (
                  <TabsTrigger key={t.value || "ALL"} value={t.value || "ALL"}>
                    {t.label}
                    {count !== undefined && <span className="ml-1.5 text-xs text-muted-foreground">{count}</span>}
                  </TabsTrigger>
                )
              })}
            </TabsList>
          </Tabs>

          <MlrMatchFilters filters={filters} onFiltersChange={setFilters} />

          {isError && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center text-destructive">
              {error instanceof Error ? error.message : "Failed to load MLR entries"}
            </div>
          )}

          <MlrMatchTable
            data={data?.data || []}
            isLoading={isLoading}
            canEdit={canEdit}
            onPin={setPinning}
            onUnpin={setUnpinning}
          />

          {totalItems > 0 && (
            <DataTablePagination
              currentPage={data?.pagination?.currentPage ?? 1}
              pageSize={data?.pagination?.pageSize ?? 20}
              totalItems={totalItems}
              totalPages={data?.pagination?.totalPages ?? 0}
              onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              onPageSizeChange={(pageSize) => setFilters((prev) => ({ ...prev, pageSize, page: 1 }))}
            />
          )}
        </CardContent>
      </Card>

      <MlrPinDialog entry={pinning} onOpenChange={(open) => !open && setPinning(null)} />

      <ConfirmDialog
        open={!!unpinning}
        onOpenChange={(open) => !open && setUnpinning(null)}
        title="Unpin MLR entry"
        description={`The matcher will evaluate ${unpinning?.transNo ?? "this entry"} again and may link it to another plan item.`}
        confirmText="Unpin"
        isLoading={unpin.isPending}
        onConfirm={() => {
          if (!unpinning) return
          unpin.mutate(unpinning.sysId, { onSettled: () => setUnpinning(null) })
        }}
      />
    </div>
  )
}

export default function MlrMatchPageClient() {
  return (
    <Suspense fallback={null}>
      <MlrMatchContent />
    </Suspense>
  )
}
