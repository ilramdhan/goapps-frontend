"use client"

import { useRouter } from "next/navigation"
import { Pencil, Trash2, Copy, Eye } from "lucide-react"

import { DataTable, type ColumnDef, type RowAction } from "@/components/shared"
import { StatusBadge } from "@/components/common"
import { Badge } from "@/components/ui/badge"
import { usePermissionContext } from "@/providers/permission-provider"

import { ldrFinal, type MBSpin } from "@/types/finance/mb-spin"

interface MBSpinTableProps {
  data: MBSpin[]
  isLoading?: boolean
  /** Omit to hide the action (caller lacks finance.yarnmaster.mbspin.update). */
  onEdit?: (mbSpin: MBSpin) => void
  /** Omit to hide the action (caller lacks finance.yarnmaster.mbspin.delete). */
  onDelete?: (mbSpin: MBSpin) => void
  onDuplicate?: (mbSpin: MBSpin) => void
}

const fmtPct = (v: number | null | undefined) => (v != null ? `${v}%` : "-")

export function MBSpinTable({ data, isLoading, onEdit, onDelete, onDuplicate }: MBSpinTableProps) {
  const router = useRouter()
  const { hasPermission } = usePermissionContext()
  // Same permission the backend already gates RPC DuplicateMBSpin behind — the
  // clone is a brand-new "R and D" record, so this reuses the "create" code
  // rather than introducing a new permission code.
  const canDuplicate = onDuplicate != null && hasPermission("finance.yarnmaster.mbspin.create")
  const columns: ColumnDef<MBSpin>[] = [
    {
      id: "mbsMgtName",
      header: "Mgt Name",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{row.mbsMgtName || "-"}</span>
          {row.supersededBySpinId ? (
            <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-400">
              Superseded → {row.supersededBySpinCode || "newer spin"}
            </Badge>
          ) : null}
        </div>
      ),
    },
    {
      id: "fgProduct",
      header: "FG (POY)",
      hideOnMobile: true,
      cell: (row) =>
        row.fgProductId ? (
          <div className="leading-tight">
            <div>
              {row.fgProductCode || "-"}
              {row.fgProductName ? ` — ${row.fgProductName}` : ""}
            </div>
            {row.fgItemCode ? (
              <div className="text-xs text-muted-foreground">{row.fgItemCode}</div>
            ) : null}
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "mbsOrionItemCode",
      header: "Orion Item Code",
      hideOnMobile: true,
      cell: (row) => row.mbsOrionItemCode || "-",
    },
    {
      id: "mbsStatus",
      header: "Status",
      width: "w-[100px]",
      hideOnMobile: true,
      cell: (row) => row.mbsStatus || <span className="text-muted-foreground">—</span>,
    },
    {
      id: "mbsFinalProduct",
      header: "FG from Recipe",
      hideOnMobile: true,
      cellClassName: "max-w-[180px] truncate",
      cell: (row) => row.mbsFinalProduct || <span className="text-muted-foreground">—</span>,
    },
    {
      id: "mbsCc",
      header: "Shade Code",
      width: "w-[110px]",
      hideOnMobile: true,
      cell: (row) => row.mbsCc || <span className="text-muted-foreground">—</span>,
    },
    {
      id: "mbsShadeName",
      header: "Shade Name",
      width: "w-[140px]",
      hideOnMobile: true,
      cell: (row) => row.mbsShadeName || <span className="text-muted-foreground">—</span>,
    },
    {
      id: "mbsDenier",
      header: "Denier",
      width: "w-[90px]",
      hideOnMobile: true,
      cell: (row) => row.mbsDenier?.toFixed(2) ?? "-",
    },
    {
      id: "mbsFilament",
      header: "Filament",
      width: "w-[90px]",
      hideOnMobile: true,
      cell: (row) => row.mbsFilament ?? "-",
    },
    {
      id: "mbsLdrCalculatedPct",
      header: "LDR Calc",
      width: "w-[90px]",
      hideOnMobile: true,
      cell: (row) => fmtPct(row.mbsLdrCalculatedPct),
    },
    {
      id: "mbsLdrAdjustmentPct",
      header: "Adjustment",
      width: "w-[100px]",
      hideOnMobile: true,
      cell: (row) => fmtPct(row.mbsLdrAdjustmentPct),
    },
    {
      id: "ldrFinal",
      header: "LDR Final",
      width: "w-[90px]",
      hideOnMobile: true,
      cell: (row) => fmtPct(ldrFinal(row)),
    },
    {
      id: "mbsLdrType",
      header: "Tipe",
      width: "w-[110px]",
      hideOnMobile: true,
      cell: (row) => <StatusBadge status={row.mbsLdrType} type="generic" size="sm" />,
    },
    {
      id: "mbsIsActive",
      header: "Status",
      width: "w-[100px]",
      cell: (row) => (
        <StatusBadge status={row.mbsIsActive ? "ACTIVE" : "INACTIVE"} type="product" size="sm" />
      ),
    },
  ]

  const actions: RowAction<MBSpin>[] = [
    {
      // ⭐ DITAMBAHKAN 2026-08-31 (P5-T3 follow-up) — no row action linked to the
      // MB Spin detail page at all previously. RowAction (data-table/types.ts)
      // has no `href` field, only `onClick`, so this navigates via `useRouter()`
      // rather than wrapping the action in a `Link`. Placed first, before Edit,
      // matching the View → Edit → Duplicate → Delete convention.
      id: "view",
      label: "View",
      icon: <Eye className="h-4 w-4" />,
      onClick: (row) => router.push(`/finance/yarn-master/mb-spins/${row.mbsId}`),
    },
  ]
  if (onEdit) {
    actions.push({
      id: "edit",
      label: "Edit",
      icon: <Pencil className="h-4 w-4" />,
      onClick: onEdit,
    })
  }
  if (canDuplicate) {
    actions.push({
      id: "duplicate",
      label: "Duplicate",
      icon: <Copy className="h-4 w-4" />,
      onClick: onDuplicate!,
      // A child spin (parent set) cannot be duplicated again (backend depth cap).
      hidden: (row) => !!row.parentSpinId,
    })
  }
  if (onDelete) {
    actions.push({
      id: "delete",
      label: "Delete",
      icon: <Trash2 className="h-4 w-4" />,
      onClick: onDelete,
      variant: "destructive",
    })
  }

  return (
    <DataTable
      tableId="yarn-master-mb-spins"
      data={data}
      columns={columns}
      keyField="mbsId"
      actions={actions}
      isLoading={isLoading}
      emptyMessage="No MB spins found"
      emptyDescription="Try adjusting your search or filter criteria"
    />
  )
}
