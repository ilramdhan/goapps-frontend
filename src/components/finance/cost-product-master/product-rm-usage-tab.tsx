"use client"

// "Used as RM" tab: parent products whose routing consumes THIS product as an RM.

import { useState } from "react"
import Link from "next/link"
import { AlertCircle } from "lucide-react"

import { EmptyState } from "@/components/common/empty-state"
import { StatusBadge } from "@/components/common/status-badge"
import { DebouncedSearchInput } from "@/components/common/debounced-search-input"
import { DataTablePagination } from "@/components/shared/data-table/data-table-pagination"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCostProductRmUsages } from "@/hooks/finance/use-cost-product-master"

// Same display as the Denier RM tab: ratio as a percentage.
const fmtRatio = (v: number) =>
  Number.isFinite(v) ? `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%` : "-"

export function ProductRmUsageTab({ productSysId }: { productSysId: number }) {
  const [search, setSearch] = useState("")
  const [includeInactive, setIncludeInactive] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const { data, isLoading, error } = useCostProductRmUsages(productSysId, { page, pageSize, search, includeInactive })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <DebouncedSearchInput
          value={search}
          onValueChange={(v) => {
            setSearch(v)
            setPage(1)
          }}
          placeholder="Search parent code, name, or ERP code"
          aria-label="Search parent products"
          containerClassName="w-full max-w-sm"
        />
        <div className="flex items-center gap-2">
          <Switch
            id="rm-usage-include-inactive"
            checked={includeInactive}
            onCheckedChange={(v) => {
              setIncludeInactive(v)
              setPage(1)
            }}
          />
          <Label htmlFor="rm-usage-include-inactive">Include inactive</Label>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2" role="status" aria-label="Loading">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Failed to load</AlertTitle>
          <AlertDescription>{error instanceof Error ? error.message : "Unknown error"}</AlertDescription>
        </Alert>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="Not used as RM"
          description="No parent product routing uses this product as a raw material."
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Shade</TableHead>
                <TableHead>Orion code</TableHead>
                <TableHead className="text-right">Ratio</TableHead>
                <TableHead>Routing</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((r) => (
                <TableRow key={`${r.parentProductSysId}-${r.routeHeadId}`}>
                  <TableCell>
                    <Link
                      href={`/finance/product-master/${r.parentProductSysId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {r.parentProductCode}
                    </Link>
                  </TableCell>
                  <TableCell>{r.parentProductName}</TableCell>
                  <TableCell>{r.parentProductTypeName || r.parentProductTypeCode}</TableCell>
                  <TableCell>{r.parentShadeCode || "-"}</TableCell>
                  <TableCell>{r.parentErpItemCode || "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmtRatio(r.ratio)}</TableCell>
                  <TableCell>
                    {r.routeHeadId ? (
                      <span className="inline-flex items-center gap-1.5">
                        <StatusBadge status={r.routingStatus} type="route" size="sm" />
                        <span className="text-xs text-muted-foreground">v{r.routingVersion}</span>
                      </span>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={r.parentIsActive ? "default" : "secondary"}>
                      {r.parentIsActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <DataTablePagination
            currentPage={data.pagination.currentPage || page}
            pageSize={pageSize}
            totalItems={data.pagination.totalItems}
            totalPages={data.pagination.totalPages}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s)
              setPage(1)
            }}
          />
        </>
      )}
    </div>
  )
}
