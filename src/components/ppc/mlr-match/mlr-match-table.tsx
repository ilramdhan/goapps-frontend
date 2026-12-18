"use client"

import Link from "next/link"
import { Link2, Link2Off } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { DataTable, type ColumnDef, type RowAction } from "@/components/shared"

import type { MlrEntry } from "@/types/ppc/mlr-match"
import { MLR_MATCH_STATUS, MLR_REASON_LABELS } from "@/types/ppc/mlr-match"

interface MlrMatchTableProps {
  data: MlrEntry[]
  isLoading?: boolean
  canEdit: boolean
  onPin: (entry: MlrEntry) => void
  onUnpin: (entry: MlrEntry) => void
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  [MLR_MATCH_STATUS.MATCHED]: "default",
  [MLR_MATCH_STATUS.UNMATCHED]: "destructive",
  [MLR_MATCH_STATUS.AMBIGUOUS]: "secondary",
  [MLR_MATCH_STATUS.PINNED]: "outline",
}

/** Short text under the status badge: the rule for MATCHED, the reason for UNMATCHED. */
export function mlrMatchDetail(e: Pick<MlrEntry, "matchStatus" | "matchRule" | "matchReason">): string {
  if (e.matchStatus === MLR_MATCH_STATUS.MATCHED && e.matchRule) return `Rule ${e.matchRule}`
  if (e.matchStatus === MLR_MATCH_STATUS.UNMATCHED && e.matchReason) {
    return MLR_REASON_LABELS[e.matchReason] ?? e.matchReason
  }
  if (e.matchStatus === MLR_MATCH_STATUS.AMBIGUOUS) return "More than one plan item fits"
  if (e.matchStatus === MLR_MATCH_STATUS.PINNED) return "Set by hand"
  return ""
}

export function MlrMatchTable({ data, isLoading, canEdit, onPin, onUnpin }: MlrMatchTableProps) {
  const columns: ColumnDef<MlrEntry>[] = [
    {
      id: "date",
      header: "Date",
      cellClassName: "whitespace-nowrap",
      cell: (row) => row.date || "-",
    },
    {
      id: "transNo",
      header: "MLR No",
      cellClassName: "font-mono text-xs",
      cell: (row) => (
        <div>
          <div>{row.transNo || "-"}</div>
          {row.mlrStatus !== "5" && (
            <div className="text-muted-foreground">status {row.mlrStatus}</div>
          )}
        </div>
      ),
    },
    {
      id: "area",
      header: "Area / Machine",
      cell: (row) => (
        <div>
          <Badge variant="outline">{row.area}</Badge>
          <span className="ml-2 font-mono text-xs">{row.machineNo || "-"}</span>
        </div>
      ),
    },
    {
      id: "soNo",
      header: "SO",
      hideOnMobile: true,
      cellClassName: "font-mono text-xs",
      cell: (row) => row.soNo || "-",
    },
    {
      id: "item",
      header: "Item",
      cell: (row) => (
        <div>
          <div className="font-mono text-xs">
            {row.itemCode || "-"}
            {row.shadeCode ? ` / ${row.shadeCode}` : ""}
          </div>
          {row.itemDesc && <div className="max-w-[220px] truncate text-muted-foreground">{row.itemDesc}</div>}
        </div>
      ),
    },
    {
      id: "qty",
      header: "Qty (kg)",
      hideOnMobile: true,
      cellClassName: "text-right tabular-nums",
      cell: (row) => row.qty || "-",
    },
    {
      id: "matchStatus",
      header: "Match",
      cell: (row) => {
        const detail = mlrMatchDetail(row)
        return (
          <div>
            {row.matchStatus ? (
              <Badge variant={STATUS_VARIANT[row.matchStatus] ?? "outline"}>{row.matchStatus}</Badge>
            ) : (
              <Badge variant="outline">Not evaluated</Badge>
            )}
            {detail && <div className="mt-1 text-xs text-muted-foreground">{detail}</div>}
          </div>
        )
      },
    },
    {
      id: "planItem",
      header: "Plan Item",
      cell: (row) =>
        row.planItemId ? (
          <Link
            href={`/production-plan/plan/${row.planItemId}`}
            className="text-primary underline-offset-2 hover:underline"
          >
            #{row.planItemId}
            <span className="ml-1 text-xs text-muted-foreground">
              {row.planItemType} {row.planItemMonth}
            </span>
          </Link>
        ) : (
          "-"
        ),
    },
  ]

  const actions: RowAction<MlrEntry>[] = canEdit
    ? [
        {
          id: "pin",
          label: "Pin to plan item",
          icon: <Link2 className="h-4 w-4" />,
          onClick: onPin,
          hidden: (row) => row.mlrStatus !== "5" && row.matchStatus !== MLR_MATCH_STATUS.PINNED,
        },
        {
          id: "unpin",
          label: "Unpin",
          icon: <Link2Off className="h-4 w-4" />,
          onClick: onUnpin,
          hidden: (row) => row.matchStatus !== MLR_MATCH_STATUS.PINNED,
        },
      ]
    : []

  return (
    <DataTable
      data={data}
      columns={columns}
      keyField="sysId"
      actions={actions}
      isLoading={isLoading}
      emptyMessage="No MLR entries found"
      emptyDescription="Entries appear after the MLR sync; adjust the filters if the list is empty"
    />
  )
}
