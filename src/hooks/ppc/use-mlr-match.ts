"use client"

// PPC MLR match hooks (PL008) — list entries with their plan item match, pin
// and unpin by hand. The BFF returns HTTP 200 with base.isSuccess = false for a
// domain failure, so every mutation checks base before it reports success.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiClient, buildQueryString } from "@/lib/api"
import type { ListMlrEntriesParams } from "@/types/ppc/mlr-match"
import {
  ListMlrEntriesResponseParser,
  PinMlrEntryResponseParser,
  UnpinMlrEntryResponseParser,
} from "@/types/ppc/mlr-match"

const mlrMatchKeys = {
  all: ["ppc", "mlr-match"] as const,
  lists: () => [...mlrMatchKeys.all, "list"] as const,
  list: (params: ListMlrEntriesParams) => [...mlrMatchKeys.lists(), JSON.stringify(params)] as const,
}

export { mlrMatchKeys }

function assertOk(base: { isSuccess: boolean; message: string } | undefined, fallback: string): void {
  if (base && !base.isSuccess) {
    throw new Error(base.message || fallback)
  }
}

export function useMlrEntries(params: ListMlrEntriesParams = {}) {
  return useQuery({
    queryKey: mlrMatchKeys.list(params),
    queryFn: async () => {
      const qs = buildQueryString(params as Record<string, unknown>)
      const raw = await apiClient.get<unknown>(`/api/v1/ppc/mlr-entries${qs}`)
      const res = ListMlrEntriesResponseParser.fromJSON(raw)
      assertOk(res.base, "Failed to load MLR entries")
      return {
        data: res.data || [],
        summary: {
          matched: Number(res.summary?.matched ?? 0),
          unmatched: Number(res.summary?.unmatched ?? 0),
          ambiguous: Number(res.summary?.ambiguous ?? 0),
          pinned: Number(res.summary?.pinned ?? 0),
          notEvaluated: Number(res.summary?.notEvaluated ?? 0),
        },
        pagination: {
          currentPage: res.pagination?.currentPage || 1,
          pageSize: res.pagination?.pageSize || 20,
          totalItems: Number(res.pagination?.totalItems ?? 0),
          totalPages: res.pagination?.totalPages || 0,
        },
      }
    },
    staleTime: 15_000,
  })
}

export function usePinMlrEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ sysId, planItemId }: { sysId: string; planItemId: number }) => {
      const raw = await apiClient.post<unknown>(
        `/api/v1/ppc/mlr-entries/${encodeURIComponent(sysId)}/pin`,
        { planItemId }
      )
      const res = PinMlrEntryResponseParser.fromJSON(raw)
      assertOk(res.base, "Failed to pin MLR entry")
      return res
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: mlrMatchKeys.all })
      toast.success("MLR entry pinned")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to pin MLR entry"),
  })
}

export function useUnpinMlrEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (sysId: string) => {
      const raw = await apiClient.post<unknown>(
        `/api/v1/ppc/mlr-entries/${encodeURIComponent(sysId)}/unpin`,
        {}
      )
      const res = UnpinMlrEntryResponseParser.fromJSON(raw)
      assertOk(res.base, "Failed to unpin MLR entry")
      return res
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: mlrMatchKeys.all })
      toast.success("MLR entry unpinned, matcher re-evaluated it")
    },
    onError: (e: Error) => toast.error(e.message || "Failed to unpin MLR entry"),
  })
}
