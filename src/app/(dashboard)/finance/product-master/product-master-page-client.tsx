"use client"

import { CheckCircle2, ChevronDown, FileSpreadsheet, Package, PauseCircle, Plus, Upload, X } from "lucide-react"
import { useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { PageHeader } from "@/components/common/page-header"
import { KpiCard, KpiGrid } from "@/components/common"
import { DebouncedSearchInput } from "@/components/common/debounced-search-input"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  BulkEditParamsDialog,
  BulkEditParamsToolbar,
  BulkProductParamJobProgressDialog,
  DeactivateProductMasterDialog,
  DeleteProductMasterDialog,
  DuplicateProductDialog,
  ProductDetailDrawer,
  ProductMasterFormDialog,
  ProductMasterTable,
  SyncFromMasterButton,
  useProductMasterTableColumns,
} from "@/components/finance/cost-product-master"
import { BulkImportDialog } from "@/components/finance/costing/bulk-import-dialog"
import { ImportDialog } from "@/components/finance/costing/import-dialog"
import {
  ProductTypeMultiCombobox,
  RmGroupMultiCombobox,
  ShadeMultiCombobox,
} from "@/components/finance/comboboxes"
import { ColumnVisibilityMenu, DataTablePagination } from "@/components/shared"
import { filterToSyncScope } from "@/components/finance/lookup-sync/scope"
import { useCostProductMasterCounts, useCostProductMasters, costProductMasterKeys } from "@/hooks/finance/use-cost-product-master"
import { useExportData } from "@/hooks/finance/use-cost-import"
import { usePermissionContext } from "@/providers/permission-provider"
import { ProductEtlDialog } from "@/components/finance/cost-product-master/product-etl-dialog"
import { useUrlState } from "@/lib/hooks"
import { exportBulkProductRouting } from "@/services/finance/cost-import-api"
import type { CostProductMaster, ListCostProductMastersParams } from "@/types/finance/cost-product-master"
import type { BulkParamJobInfo } from "@/types/finance/cost-product-param-bulk"

const defaultFilters: ListCostProductMastersParams = {
  search: "",
  productTypeIds: [],
  shadeCodes: [],
  rmGroupCodes: [],
  activeFilter: "active",
  // sortBy/sortOrder must be listed here — useUrlState only tracks keys present in defaultValues.
  sortBy: "",
  sortOrder: undefined,
  page: 1,
  pageSize: 20,
}

type FilterKey = keyof ListCostProductMastersParams
type FilterValue = ListCostProductMastersParams[FilterKey]

// Custom URL (de)serialization so array filters appear as CSV (?productTypeIds=1,2,3)
// instead of JSON, and are omitted entirely when empty.
function serializeFilters(key: FilterKey, value: FilterValue): string | undefined {
  if (Array.isArray(value)) return value.length > 0 ? value.join(",") : undefined
  if (value === undefined || value === null || value === "") return undefined
  return String(value)
}

function deserializeFilters(key: FilterKey, value: string | null, defaultValue: FilterValue): FilterValue {
  if (key === "productTypeIds") {
    if (!value) return defaultValue
    return value
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
  }
  if (key === "shadeCodes" || key === "rmGroupCodes") {
    if (!value) return defaultValue
    return value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  }
  if (value === null) return defaultValue
  if (typeof defaultValue === "number") {
    const num = Number(value)
    return Number.isNaN(num) ? defaultValue : num
  }
  return value as FilterValue
}

export default function ProductMasterPageClient() {
  const [filters, setFilters] = useUrlState<ListCostProductMastersParams>({
    defaultValues: defaultFilters,
    serialize: serializeFilters,
    deserialize: deserializeFilters,
  })
  const { data, isLoading } = useCostProductMasters(filters)
  const { data: counts, isLoading: countsLoading } = useCostProductMasterCounts()
  const queryClient = useQueryClient()
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const { columns, visibility, toggle, setAll, reset } = useProductMasterTableColumns()

  const [formOpen, setFormOpen] = useState(false)
  const [etlOpen, setEtlOpen] = useState(false)
  const { hasPermission } = usePermissionContext()
  const [deactivateOpen, setDeactivateOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [viewId, setViewId] = useState<number | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [bulkImportOpen, setBulkImportOpen] = useState(false)
  const [paramsImportOpen, setParamsImportOpen] = useState(false)
  // Both bulk menu items open the same unified ETL dialog, differing only by kind.
  const [editing, setEditing] = useState<CostProductMaster | null>(null)
  const [bulkExportLoading, setBulkExportLoading] = useState(false)

  // F4 — bulk edit params across multiple selected products.
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkEditOpen, setBulkEditOpen] = useState(false)
  const [bulkJob, setBulkJob] = useState<BulkParamJobInfo | undefined>(undefined)
  const [bulkProgressOpen, setBulkProgressOpen] = useState(false)

  const { exportEntity, loading: exportLoading } = useExportData()

  // Deep links from ERP coverage: ?erpItemCode=<code> prefills search, ?createFromErp=<code> opens create.
  // erpItemCode is consumed once (moved into search) so a reload or Clear is not overwritten.
  const erpItemCodeParam = searchParams?.get("erpItemCode") ?? ""
  const createFromErpParam = searchParams?.get("createFromErp") ?? ""
  useEffect(() => {
    if (!erpItemCodeParam) return
    // Built by hand: setFilters preserves unmanaged params, so it cannot drop erpItemCode.
    const params = new URLSearchParams(searchParams.toString())
    params.delete("erpItemCode")
    params.delete("page")
    params.set("search", erpItemCodeParam)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [erpItemCodeParam])
  useEffect(() => {
    if (createFromErpParam) {
      setEditing(null)
      setFormOpen(true)
    }
  }, [createFromErpParam])

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }
  function openEdit(p: CostProductMaster) {
    setEditing(p)
    setFormOpen(true)
  }
  function openDeactivate(p: CostProductMaster) {
    setEditing(p)
    setDeactivateOpen(true)
  }
  function openDelete(p: CostProductMaster) {
    setEditing(p)
    setDeleteOpen(true)
  }
  // A deleted product must not stay targeted by bulk edit.
  function handleDeleted(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }
  function openDuplicate(p: CostProductMaster) {
    setEditing(p)
    setDuplicateOpen(true)
  }
  function openView(p: CostProductMaster) {
    setViewId(p.productSysId)
    setViewOpen(true)
  }

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const pageIds = items.map((p) => p.productSysId)
      const allSelected = pageIds.length > 0 && pageIds.every((id) => prev.has(id))
      const next = new Set(prev)
      if (allSelected) {
        pageIds.forEach((id) => next.delete(id))
      } else {
        pageIds.forEach((id) => next.add(id))
      }
      return next
    })
  }

  function handleBulkQueued(job: BulkParamJobInfo) {
    setBulkEditOpen(false)
    setBulkJob(job)
    setBulkProgressOpen(true)
  }

  function handleBulkSettled() {
    setSelectedIds(new Set())
    setBulkJob(undefined)
    // Job submission already invalidates product-master + parameter caches; refresh again now
    // that the job has actually reached a terminal status, so per-product param values (which
    // only change once the async job completes) reflect the finished state, not just the QUEUED
    // moment.
    void queryClient.invalidateQueries({ queryKey: costProductMasterKeys.all })
    void queryClient.invalidateQueries({ queryKey: ["finance", "cost-product-parameter"] })
  }

  function handleSort(sortKey: string) {
    // asc → desc toggle on the active column; a new column always starts asc.
    const nextOrder = filters.sortBy === sortKey && filters.sortOrder === "asc" ? "desc" : "asc"
    setFilters({ ...filters, sortBy: sortKey, sortOrder: nextOrder, page: 1 })
  }

  function handleExport() {
    // The export RPC only knows search and status; type/shade/RM filters are not applied.
    void exportEntity("product_master", {
      search: filters.search?.trim() ?? "",
      activeFilter: filters.activeFilter || "active",
    })
  }

  async function handleBulkExport() {
    setBulkExportLoading(true)
    try {
      const isFiltered = hasNarrowingFilter
      const visibleItems = data?.items ?? []
      // The backend reads an empty id list as "export everything".
      if (isFiltered && (isLoading || visibleItems.length === 0)) {
        toast.error("Tidak ada produk yang tampil untuk diexport", {
          description: "Tunggu data selesai dimuat atau ubah filter.",
        })
        return
      }
      const productSysIds = isFiltered ? visibleItems.map((p) => p.productSysId) : undefined
      const result = await exportBulkProductRouting({ productSysIds })
      toast.success(`Export dijadwalkan — Job #${result.jobId}`, {
        description: "File akan tersedia di halaman Import Jobs setelah selesai diproses.",
        action: {
          label: "Lihat Jobs",
          onClick: () => router.push("/finance/import-jobs"),
        },
        duration: 8000,
      })
    } catch (e) {
      toast.error(`Export gagal: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBulkExportLoading(false)
    }
  }

  const items = data?.items ?? []
  const pagination = data?.pagination
  const totalItems = Number(pagination?.totalItems ?? 0)
  // Filters that narrow the result set; status is excluded (bulk export has always ignored it).
  const hasNarrowingFilter =
    !!filters.search ||
    !!filters.productTypeIds?.length ||
    !!filters.shadeCodes?.length ||
    !!filters.rmGroupCodes?.length
  const canClear = hasNarrowingFilter || (filters.activeFilter || "active") !== "active"

  function clearFilters() {
    setFilters({
      ...filters,
      search: "",
      productTypeIds: [],
      shadeCodes: [],
      rmGroupCodes: [],
      activeFilter: "active",
      page: 1,
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Master"
        subtitle="Costing product identity (CPM_). Codes are auto-generated as CST + type + YYMM + 6-digit sequence."
        className="pb-0"
      >
        {/* Import dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" aria-label="Import">
              <Upload className="h-4 w-4" />
              <span className="hidden sm:inline">Import</span>
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setImportOpen(true)}>
              Import Produk
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setBulkImportOpen(true)}>
              Import Produk + Routing (Bulk)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setParamsImportOpen(true)}>
              Import Params Saja (Bulk)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Export dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={exportLoading || bulkExportLoading} aria-label="Export">
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={handleExport}>
              Export Produk
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void handleBulkExport()}>
              Export Produk + Routing
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <SyncFromMasterButton
          scope={filterToSyncScope(filters)}
          title="Sync dari master (semua produk terfilter)"
          label="Sync dari master (filter)"
        />

        {hasPermission("finance.product.master.sync") && (
          <Button variant="outline" onClick={() => setEtlOpen(true)}>
            Sync from Oracle
          </Button>
        )}

        <Button onClick={openCreate} aria-label="New product">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New product</span>
        </Button>
      </PageHeader>

      <KpiGrid cols={3}>
        <KpiCard title="Total products" value={counts?.total ?? 0} icon={Package} loading={countsLoading} />
        <KpiCard title="Active" value={counts?.active ?? 0} icon={CheckCircle2} loading={countsLoading} />
        <KpiCard title="Inactive" value={counts?.inactive ?? 0} icon={PauseCircle} loading={countsLoading} />
      </KpiGrid>

      {/* Filter toolbar — one control per row on mobile, equal h-9 controls. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DebouncedSearchInput
          value={filters.search || ""}
          onValueChange={(search) => setFilters({ ...filters, search, page: 1 })}
          placeholder="Search code, name, Left No, item code, or shade…"
          aria-label="Search products"
          containerClassName="min-w-0 sm:col-span-2 lg:col-span-4"
          className="h-9"
        />
        <ProductTypeMultiCombobox
          value={filters.productTypeIds ?? []}
          onChange={(productTypeIds) => setFilters({ ...filters, productTypeIds, page: 1 })}
          placeholder="All product types"
          className="h-9 min-w-0 overflow-hidden"
        />
        <ShadeMultiCombobox
          allowCustom
          value={filters.shadeCodes ?? []}
          onChange={(shadeCodes) => setFilters({ ...filters, shadeCodes, page: 1 })}
          className="h-9 min-w-0 overflow-hidden"
        />
        <RmGroupMultiCombobox
          value={filters.rmGroupCodes ?? []}
          onChange={(rmGroupCodes) => setFilters({ ...filters, rmGroupCodes, page: 1 })}
          className="h-9 min-w-0 overflow-hidden"
        />
        <Select
          value={filters.activeFilter || "active"}
          onValueChange={(v) => setFilters({ ...filters, activeFilter: v as "all" | "active" | "inactive", page: 1 })}
        >
          <SelectTrigger className="h-9 w-full min-w-0" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Active only</SelectItem>
            <SelectItem value="inactive">Inactive only</SelectItem>
            <SelectItem value="all">All</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
          {canClear && (
            <Button type="button" variant="ghost" className="h-9" onClick={clearFilters}>
              <X className="h-4 w-4" />
              Clear
            </Button>
          )}
          <ColumnVisibilityMenu
            columns={columns}
            visibility={visibility}
            onToggle={toggle}
            onSetAll={setAll}
            onReset={reset}
            className="h-9"
          />
        </div>
      </div>

      <BulkEditParamsToolbar selectedCount={selectedIds.size} selectedIds={[...selectedIds]} onOpen={() => setBulkEditOpen(true)} />

      <ProductMasterTable
        items={items}
        isLoading={isLoading}
        onEdit={openEdit}
        onDeactivate={openDeactivate}
        onDelete={openDelete}
        onView={openView}
        onDuplicate={openDuplicate}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        onSort={handleSort}
        visibility={visibility}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onToggleSelectAll={toggleSelectAll}
      />

      {totalItems > 0 && (
        <DataTablePagination
          currentPage={Number(pagination?.currentPage ?? 1)}
          pageSize={Number(pagination?.pageSize ?? 20)}
          totalItems={totalItems}
          totalPages={Number(pagination?.totalPages ?? 0)}
          onPageChange={(page) => setFilters({ ...filters, page })}
          onPageSizeChange={(pageSize) => setFilters({ ...filters, pageSize, page: 1 })}
        />
      )}

      <ImportDialog
        entity="product_master"
        open={importOpen}
        onOpenChange={setImportOpen}
        onSuccess={() =>
          queryClient.invalidateQueries({ queryKey: costProductMasterKeys.all })
        }
      />
      <ProductMasterFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} />
      {hasPermission("finance.product.master.sync") && <ProductEtlDialog open={etlOpen} onOpenChange={setEtlOpen} />}
      <DeactivateProductMasterDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        product={editing}
      />
      <DeleteProductMasterDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        product={editing}
        onDeleted={handleDeleted}
      />
      <DuplicateProductDialog
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        product={editing}
      />
      <BulkImportDialog open={bulkImportOpen} onOpenChange={setBulkImportOpen} kind="product_routing" />
      <BulkImportDialog open={paramsImportOpen} onOpenChange={setParamsImportOpen} kind="params_only" />
      <ProductDetailDrawer productSysId={viewId} open={viewOpen} onOpenChange={setViewOpen} />
      <BulkEditParamsDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        productSysIds={[...selectedIds]}
        onQueued={handleBulkQueued}
      />
      <BulkProductParamJobProgressDialog
        open={bulkProgressOpen}
        onOpenChange={setBulkProgressOpen}
        jobId={bulkJob?.jobId}
        jobCode={bulkJob?.jobCode}
        onSettled={handleBulkSettled}
      />
    </div>
  )
}
