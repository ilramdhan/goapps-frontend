// Pure helpers for the Std cost tab: number formatting and the per-branch formula text.
import type { ErpStdCostRow } from "@/types/finance/erp-integration"

export const fmtCost = (v: string) => (v === "" || Number.isNaN(Number(v)) ? "" : Number(v).toFixed(5))
export const fmtPct = (v: string) => (v === "" || Number.isNaN(Number(v)) ? "" : Number(v).toFixed(2))
export const fmtQty = (v: string) => (v === "" || Number.isNaN(Number(v)) ? "" : Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 }))

/** Round half away from zero to 5 dp (R5). */
export const r5 = (n: number) => (Math.sign(n) * Math.round(Math.abs(n) * 1e5 + 1e-9)) / 1e5
const f = (v: string) => fmtCost(v) || "?"

/** Formula lines with the row's real numbers substituted; branch by source/basis. */
export function stdCostSteps(r: ErpStdCostRow): string[] {
  const std = fmtCost(r.stdCost) || "?"
  let lines: string[]
  if (r.source === "GOAPPS_MB") {
    lines = [`Std = cost per unit of MB costing (axCost) = ${f(r.axCost)}`]
  } else if (r.source === "GOAPPS_DERIVED" && r.basis === "COST") {
    // Stored conv is authoritative; recompute only when the backend left it empty.
    const conv = r.convCost ? f(r.convCost) : fmtCost(String(r5(Number(r.axConvCost) - Number(r.valueLoss))))
    lines = [
      `Conv = R5(axConvCost − valueLoss) = R5(${f(r.axConvCost)} − ${f(r.valueLoss)}) = ${conv}`,
      `Std = R5(chpCost × chpConKg + conv) = R5(${f(r.chpCost)} × ${r.chpConKg || "?"} + ${conv}) = ${std}`,
    ]
  } else if (r.source === "GOAPPS_DERIVED") {
    lines = [`Std = R5(sellingPrice − valueLoss) = R5(${f(r.sellingPrice)} − ${f(r.valueLoss)}) = ${std}`]
  } else {
    lines = [`Std = R5(chpCost × chpConKg + axConvCost) = R5(${f(r.chpCost)} × ${r.chpConKg || "?"} + ${f(r.axConvCost)}) = ${std}`]
  }
  if (r.axCost) lines.push(`prodValueLoss = R5(std − axCost) = R5(${std} − ${f(r.axCost)}) = ${f(r.prodValueLoss)}`)
  return lines
}
