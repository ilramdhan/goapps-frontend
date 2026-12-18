// PPC plan progress types (PL009) — re-export generated types + parsers + UI helpers.

export type {
  PlanItemProgress,
  DemandProgress,
  UnallocatedActual,
  GetPlanItemProgressResponse,
  GetDemandProgressResponse,
  GetUnallocatedActualsResponse,
} from "@/types/generated/ppc/v1/plan_progress"

export {
  GetPlanItemProgressResponse as GetPlanItemProgressResponseParser,
  GetDemandProgressResponse as GetDemandProgressResponseParser,
  GetUnallocatedActualsResponse as GetUnallocatedActualsResponseParser,
} from "@/types/generated/ppc/v1/plan_progress"

/** Derived progress status (never stored; see PLD-04). */
export const PROGRESS_STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "Not started",
  PARTIAL: "In progress",
  FULFILLED: "Fulfilled",
}

/** Why an MLR actual reached no plan item (PLD-04). */
export const UNALLOCATED_REASON_LABELS: Record<string, string> = {
  NO_MLR: "No running MLR for this lot and machine",
  MLR_UNMATCHED: "MLR entry has no plan item",
  MLR_AMBIGUOUS: "MLR entry matches several plan items",
  MLR_PENDING: "MLR entry not evaluated yet",
  NO_POSITION_MAP: "SPG position has no MLR line mapping",
}

/** Progress as a whole percent clamped to 0..100; a non-positive target is 0. */
export function progressPercent(actual: string | number, target: string | number): number {
  const a = Number(actual)
  const t = Number(target)
  if (!Number.isFinite(a) || !Number.isFinite(t) || t <= 0 || a <= 0) return 0
  return Math.min(100, Math.round((a / t) * 100))
}

/** "1,200 / 5,000 kg" style label for a progress pair. */
export function progressQtyLabel(actual: string, target: string): string {
  const fmt = (v: string) => {
    const n = Number(v)
    return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 3 }) : "-"
  }
  return `${fmt(actual)} / ${fmt(target)} kg`
}

/** Plan range of a month "YYYY-MM": first and last day as ISO dates. */
export function monthRange(month: string): { from: string; to: string } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month)
  if (!m) return null
  const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` }
}
