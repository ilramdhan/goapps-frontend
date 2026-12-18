"use client"

import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import {
  PROGRESS_STATUS_LABELS,
  progressPercent,
  progressQtyLabel,
} from "@/types/ppc/plan-progress"

interface ProgressCellProps {
  qtyActual: string
  qtyTarget: string
  status: string
  className?: string
}

/** Actual vs target bar with its kg label and derived status. */
export function ProgressCell({ qtyActual, qtyTarget, status, className }: ProgressCellProps) {
  const pct = progressPercent(qtyActual, qtyTarget)
  return (
    <div className={cn("min-w-[140px] space-y-1", className)}>
      <Progress value={pct} aria-label={`Progress ${pct}%`} />
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
        <span>{progressQtyLabel(qtyActual, qtyTarget)}</span>
        <span>{PROGRESS_STATUS_LABELS[status] ?? status ?? "-"}</span>
      </div>
    </div>
  )
}
