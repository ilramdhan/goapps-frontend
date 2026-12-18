"use client"

// PPC plan progress hooks (PL009) — progress of plan items / demands and the
// unallocated MLR actuals summary, all derived from MLR actuals (PLD-04).

import { useQuery } from "@tanstack/react-query"

import { apiClient, buildQueryString } from "@/lib/api"
import {
  GetDemandProgressResponseParser,
  GetPlanItemProgressResponseParser,
  GetUnallocatedActualsResponseParser,
  monthRange,
} from "@/types/ppc/plan-progress"

export const planProgressKeys = {
  all: ["ppc", "plan-progress"] as const,
  planItems: (ids: number[]) => [...planProgressKeys.all, "plan-items", ids.join(",")] as const,
  demands: (ids: number[]) => [...planProgressKeys.all, "demands", ids.join(",")] as const,
  unallocated: (from: string, to: string) => [...planProgressKeys.all, "unallocated", from, to] as const,
}

function assertOk(base: { isSuccess: boolean; message: string } | undefined, fallback: string): void {
  if (base && !base.isSuccess) throw new Error(base.message || fallback)
}

/** Progress of the given plan items, keyed by plan item id. Disabled for an empty list. */
export function usePlanItemProgress(planItemIds: number[]) {
  return useQuery({
    queryKey: planProgressKeys.planItems(planItemIds),
    enabled: planItemIds.length > 0,
    queryFn: async () => {
      const qs = buildQueryString({ planItemIds: planItemIds.join(",") })
      const raw = await apiClient.get<unknown>(`/api/v1/ppc/plan-progress/plan-items${qs}`)
      const res = GetPlanItemProgressResponseParser.fromJSON(raw)
      assertOk(res.base, "Failed to load plan item progress")
      return new Map((res.data || []).map((p) => [Number(p.planItemId), p]))
    },
    staleTime: 30_000,
  })
}

/** Progress of the given demands, keyed by demand id. Disabled for an empty list. */
export function useDemandProgress(demandIds: number[]) {
  return useQuery({
    queryKey: planProgressKeys.demands(demandIds),
    enabled: demandIds.length > 0,
    queryFn: async () => {
      const qs = buildQueryString({ demandIds: demandIds.join(",") })
      const raw = await apiClient.get<unknown>(`/api/v1/ppc/plan-progress/demands${qs}`)
      const res = GetDemandProgressResponseParser.fromJSON(raw)
      assertOk(res.base, "Failed to load demand progress")
      return new Map((res.data || []).map((p) => [Number(p.demandId), p]))
    },
    staleTime: 30_000,
  })
}

/** MLR actuals of a month ("YYYY-MM") that reached no plan item, per reason. */
export function useUnallocatedActuals(month: string) {
  const range = monthRange(month)
  return useQuery({
    queryKey: planProgressKeys.unallocated(range?.from ?? "", range?.to ?? ""),
    enabled: !!range,
    queryFn: async () => {
      const qs = buildQueryString({ fromDate: range?.from, toDate: range?.to })
      const raw = await apiClient.get<unknown>(`/api/v1/ppc/plan-progress/unallocated${qs}`)
      const res = GetUnallocatedActualsResponseParser.fromJSON(raw)
      assertOk(res.base, "Failed to load unallocated actuals")
      return res.data || []
    },
    staleTime: 30_000,
  })
}
