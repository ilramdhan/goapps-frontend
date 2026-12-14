"use client"

import { useMemo } from "react"
import Link from "next/link"
import { Beaker } from "lucide-react"

import { EmptyState } from "@/components/common/empty-state"
import { StatusBadge } from "@/components/common/status-badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { SortableHeader } from "@/components/shared/data-table/sortable-header"
import { useColumnVisibility } from "@/components/shared/data-table/use-column-visibility"
import type { ColumnDef } from "@/components/shared/data-table/types"
import type { MBHead, MBHeadEntryStatus } from "@/types/finance/mb-head"

// v2: all columns visible by default; the new key drops older saved hidden-column state.
export const MB_RECIPE_TABLE_ID = "finance-mb-recipe-v2"

// Bulk Regenerate (the only feature that opts into `selectable`) re-triggers a
// SUBSET of Unvalidate → Submit → Validate adapted to each row's own starting
// status (see MbRecipeBulkJobProgressDialog): VALIDATED needs all 3 stages,
// SUBMITTED needs only Validate, DRAFT needs Submit → Validate. Anything else
// (APPROVED, REJECTED, REVOKED, UNLOCK_REQUESTED, …) has no legal path through
// that chain and stays out of scope for this feature.
export const BULK_REGENERATE_ELIGIBLE_STATUSES: ReadonlySet<string> = new Set<MBHeadEntryStatus>([
  "DRAFT",
  "SUBMITTED",
  "VALIDATED",
])

// Backend sort keys actually accepted by ListMBHeadsRequest.sort_by (buf.validate `in:` list).
// Only columns whose id is in this set get a clickable SortableHeader — every other column
// renders as a plain, non-sortable TableHead so clicking it can't silently mis-sort the list
// (the repository falls back to mbh_mb_costing for any unrecognized sort key without erroring).
const BACKEND_SORTABLE_KEYS = new Set(["mbh_mb_costing", "mbh_denier", "created_at"])

// Column ids double as backend sort keys (proto ListMBHeadsRequest sort_by values) where supported.
export const MB_RECIPE_COLUMNS: ColumnDef<MBHead>[] = [
  { id: "dev_code", header: "Dev No", canHide: false },
  { id: "shade_code", header: "Shade Code" },
  { id: "shade_name", header: "Shade Name" },
  { id: "mbh_mb_costing", header: "MB Costing" },
  { id: "mbh_denier", header: "Denier" },
  { id: "mbh_status", header: "Status" },
  { id: "mbh_final_product", header: "Final Product" },
  { id: "mbh_cross_section", header: "Cross Section" },
  { id: "mbh_lusture_code", header: "Lusture" },
  { id: "is_boughtout", header: "Bought-out" },
  { id: "is_active", header: "Active" },
  { id: "entry_status", header: "Entry Status" },
  { id: "current_version", header: "Version" },
  { id: "mbh_orion_item_code", header: "Orion Item Code" },
]

/** Page-level hook so the visibility toggle can live in the filter toolbar. */
export function useMbRecipeTableColumns() {
  const columns = useMemo(() => MB_RECIPE_COLUMNS, [])
  const { visibility, toggle, setAll, reset } = useColumnVisibility(MB_RECIPE_TABLE_ID, columns)
  return { columns, visibility, toggle, setAll, reset }
}

interface Props {
  items: MBHead[]
  isLoading?: boolean
  sortBy?: string
  sortOrder?: "asc" | "desc"
  onSort: (sortKey: string) => void
  visibility: Record<string, boolean>
  /**
   * Bulk-selection state, keyed by `mbhId` → the row's `entryStatus` AT THE
   * MOMENT IT WAS SELECTED. A Map (not a Set) so the adaptive orchestration in
   * MbRecipeBulkJobProgressDialog can bucket selected items by starting status
   * without re-deriving it later — selection can span multiple pages, so a
   * later page's `items` list may no longer contain an earlier page's selected
   * rows. Both props are optional — omitting them (e.g. any other future
   * caller of this table) simply hides the checkbox column entirely, so this
   * is additive and does not change the table's behavior for callers that
   * don't opt in.
   */
  selectedIds?: Map<string, MBHeadEntryStatus>
  onSelectionChange?: (ids: Map<string, MBHeadEntryStatus>) => void
  /**
   * Opt-in override for the HEADER checkbox: when provided, ticking it selects
   * every eligible row MATCHING THE CURRENT FILTER across ALL pages (the parent
   * fetches them), not just the ~20 rows currently rendered. Without it the
   * header checkbox keeps its page-scoped behaviour.
   */
  onToggleAllMatching?: (checked: boolean) => void
  /** True while onToggleAllMatching is fetching — disables the header checkbox. */
  isSelectingAll?: boolean
}

export function MbRecipeTable({
  items,
  isLoading,
  sortBy,
  sortOrder,
  onSort,
  visibility,
  selectedIds,
  onSelectionChange,
  onToggleAllMatching,
  isSelectingAll,
}: Props) {
  const show = (id: string) => visibility[id] !== false
  const selectable = selectedIds !== undefined && onSelectionChange !== undefined
  const visibleCount = MB_RECIPE_COLUMNS.filter((c) => show(c.id)).length + (selectable ? 1 : 0)

  const sortProps = { currentSortBy: sortBy, currentSortOrder: sortOrder, onSort }

  // Bulk Regenerate (the only feature that opts into `selectable`) adapts its
  // stage chain to each row's starting status — DRAFT/SUBMITTED/VALIDATED all
  // have a legal path through it (see MbRecipeBulkJobProgressDialog). Anything
  // else has no legal path and stays disabled up front instead of letting the
  // attempt surface as a reported failure.
  const eligibleItems = items.filter((mb) => BULK_REGENERATE_ELIGIBLE_STATUSES.has(mb.entryStatus))
  const selectedCount = eligibleItems.filter((mb) => selectedIds?.has(mb.mbhId)).length
  const allSelected = eligibleItems.length > 0 && selectedCount === eligibleItems.length
  const someSelected = selectedCount > 0 && !allSelected

  // mb.entryStatus is typed as a plain `string` on the generated proto message;
  // eligibility is already gated by BULK_REGENERATE_ELIGIBLE_STATUSES before any
  // caller reaches this cast, so it's safe to narrow here.
  function eligibleStatus(mb: MBHead): MBHeadEntryStatus {
    return mb.entryStatus as MBHeadEntryStatus
  }

  function toggleAll(checked: boolean) {
    if (!onSelectionChange || !selectedIds) return
    const next = new Map(selectedIds)
    if (checked) {
      eligibleItems.forEach((mb) => next.set(mb.mbhId, eligibleStatus(mb)))
    } else {
      eligibleItems.forEach((mb) => next.delete(mb.mbhId))
    }
    onSelectionChange(next)
  }

  function toggleRow(mb: MBHead, checked: boolean) {
    if (!onSelectionChange || !selectedIds) return
    const next = new Map(selectedIds)
    if (checked) next.set(mb.mbhId, eligibleStatus(mb))
    else next.delete(mb.mbhId)
    onSelectionChange(next)
  }

  const col = (id: string) => MB_RECIPE_COLUMNS.find((c) => c.id === id)!

  function renderHeader(col: ColumnDef<MBHead>, className?: string) {
    if (BACKEND_SORTABLE_KEYS.has(col.id)) {
      return <SortableHeader key={col.id} label={col.header} sortKey={col.id} className={className} {...sortProps} />
    }
    return (
      <TableHead key={col.id} className={className}>
        {col.header}
      </TableHead>
    )
  }

  return (
    <div className="rounded-md border overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {selectable && (
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={(checked) =>
                      onToggleAllMatching
                        ? onToggleAllMatching(checked === true)
                        : toggleAll(checked === true)
                    }
                    disabled={isSelectingAll || (!onToggleAllMatching && eligibleItems.length === 0)}
                    aria-label={
                      onToggleAllMatching
                        ? "Select all eligible rows matching the current filter (DRAFT, SUBMITTED, or VALIDATED), across every page"
                        : "Select all eligible rows (DRAFT, SUBMITTED, or VALIDATED)"
                    }
                  />
                </TableHead>
              )}
              {show("dev_code") && renderHeader(col("dev_code"), selectable ? "w-32" : "w-32 pl-4")}
              {show("shade_code") && renderHeader(col("shade_code"), "w-28")}
              {show("shade_name") && renderHeader(col("shade_name"))}
              {show("mbh_mb_costing") && renderHeader(col("mbh_mb_costing"))}
              {show("mbh_denier") && renderHeader(col("mbh_denier"), "w-24")}
              {show("mbh_status") && renderHeader(col("mbh_status"), "w-28")}
              {show("mbh_final_product") && renderHeader(col("mbh_final_product"))}
              {show("mbh_cross_section") && renderHeader(col("mbh_cross_section"))}
              {show("mbh_lusture_code") && renderHeader(col("mbh_lusture_code"), "w-24")}
              {show("is_boughtout") && renderHeader(col("is_boughtout"), "w-28")}
              {show("is_active") && renderHeader(col("is_active"), "w-24")}
              {show("entry_status") && renderHeader(col("entry_status"), "w-32")}
              {show("current_version") && renderHeader(col("current_version"), "w-24")}
              {show("mbh_orion_item_code") && renderHeader(col("mbh_orion_item_code"), "pr-4")}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {selectable && <TableCell className="pl-4"><Skeleton className="h-4 w-4" /></TableCell>}
                  {show("dev_code") && (
                    <TableCell className={selectable ? undefined : "pl-4"}>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                  )}
                  {show("shade_code") && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                  {show("shade_name") && <TableCell><Skeleton className="h-4 w-40" /></TableCell>}
                  {show("mbh_mb_costing") && <TableCell><Skeleton className="h-4 w-40" /></TableCell>}
                  {show("mbh_denier") && <TableCell><Skeleton className="h-4 w-12" /></TableCell>}
                  {show("mbh_status") && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                  {show("mbh_final_product") && <TableCell><Skeleton className="h-4 w-28" /></TableCell>}
                  {show("mbh_cross_section") && <TableCell><Skeleton className="h-4 w-20" /></TableCell>}
                  {show("mbh_lusture_code") && <TableCell><Skeleton className="h-4 w-16" /></TableCell>}
                  {show("is_boughtout") && <TableCell><Skeleton className="h-4 w-12" /></TableCell>}
                  {show("is_active") && <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>}
                  {show("entry_status") && <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>}
                  {show("current_version") && <TableCell><Skeleton className="h-4 w-8" /></TableCell>}
                  {show("mbh_orion_item_code") && <TableCell className="pr-4"><Skeleton className="h-4 w-24" /></TableCell>}
                </TableRow>
              ))}
            {!isLoading && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={visibleCount} className="p-0">
                  <EmptyState
                    icon={Beaker}
                    title="No MB recipes found"
                    description="Try adjusting your search or filters."
                    className="border-0 rounded-none"
                  />
                </TableCell>
              </TableRow>
            )}
            {items.map((mb) => (
              <TableRow key={mb.mbhId} className="relative cursor-pointer hover:bg-muted/50">
                {selectable && (
                  // ⚠ The row-navigation Link below lives inside the dev_code cell but is
                  // `absolute inset-0` against the TableRow's `relative` (the row is the
                  // positioned ancestor, not the cell) — so it visually covers the WHOLE
                  // row, not just that one cell, and (being later in DOM order) paints on
                  // top of any other z-index:auto sibling. `relative z-10` here lifts this
                  // cell into its own stacking context above that overlay so the checkbox
                  // stays clickable instead of triggering navigation.
                  <TableCell
                    className="relative z-10 pl-4"
                    title={
                      BULK_REGENERATE_ELIGIBLE_STATUSES.has(mb.entryStatus)
                        ? undefined
                        : "Only DRAFT, SUBMITTED, or VALIDATED recipes can be selected for Regenerate"
                    }
                  >
                    <Checkbox
                      checked={selectedIds?.has(mb.mbhId) ?? false}
                      onCheckedChange={(checked) => toggleRow(mb, checked === true)}
                      disabled={!BULK_REGENERATE_ELIGIBLE_STATUSES.has(mb.entryStatus)}
                      aria-label={`Select ${mb.devCode || mb.mbhId}`}
                    />
                  </TableCell>
                )}
                {show("dev_code") && (
                  <TableCell className={selectable ? "font-mono text-xs" : "pl-4 font-mono text-xs"}>
                    <Link href={`/finance/mb-recipe/${mb.mbhId}`} className="absolute inset-0">
                      <span className="sr-only">View {mb.devCode}</span>
                    </Link>
                    {mb.devCode || "—"}
                  </TableCell>
                )}
                {show("shade_code") && <TableCell className="font-mono text-xs">{mb.shadeCode || "—"}</TableCell>}
                {show("shade_name") && <TableCell>{mb.shadeName || "—"}</TableCell>}
                {show("mbh_mb_costing") && <TableCell className="text-xs">{mb.mbhMbCosting || "—"}</TableCell>}
                {show("mbh_denier") && <TableCell>{mb.mbhDenier ?? "—"}</TableCell>}
                {show("mbh_status") && <TableCell>{mb.mbhStatus || "—"}</TableCell>}
                {show("mbh_final_product") && <TableCell>{mb.mbhFinalProduct || "—"}</TableCell>}
                {show("mbh_cross_section") && <TableCell>{mb.crossSection || "—"}</TableCell>}
                {show("mbh_lusture_code") && <TableCell className="font-mono text-xs">{mb.lustureCode || "—"}</TableCell>}
                {show("is_boughtout") && <TableCell>{mb.isBoughtout ? "Yes" : "No"}</TableCell>}
                {show("is_active") && (
                  <TableCell>
                    <StatusBadge status={mb.mbhIsActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" />
                  </TableCell>
                )}
                {show("entry_status") && (
                  <TableCell>
                    <StatusBadge status={mb.entryStatus} type="mbhead" size="sm" />
                  </TableCell>
                )}
                {show("current_version") && (
                  <TableCell className="text-sm">{mb.currentVersion}</TableCell>
                )}
                {show("mbh_orion_item_code") && (
                  <TableCell className="pr-4 font-mono text-xs">{mb.mbhOrionItemCode || "—"}</TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
