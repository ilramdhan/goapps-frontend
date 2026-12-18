"use client"

import { useUnallocatedActuals } from "@/hooks/ppc/use-plan-progress"
import { UNALLOCATED_REASON_LABELS } from "@/types/ppc/plan-progress"

/** Month summary of MLR actuals that reached no plan item, per reason (PLD-04). */
export function UnallocatedActualsPanel({ month }: { month: string }) {
  const { data, isLoading, isError } = useUnallocatedActuals(month)

  if (isLoading || isError || !data || data.length === 0) return null

  return (
    <div className="rounded-lg border p-3">
      <div className="mb-2 text-sm font-medium">Actuals not linked to a plan item</div>
      <ul className="space-y-1 text-sm">
        {data.map((u) => (
          <li key={u.reason} className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">{UNALLOCATED_REASON_LABELS[u.reason] ?? u.reason}</span>
            <span className="tabular-nums">
              {Number(u.rows).toLocaleString("en-US")} rows ·{" "}
              {Number(u.qtyBobbin).toLocaleString("en-US", { maximumFractionDigits: 3 })} kg
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
