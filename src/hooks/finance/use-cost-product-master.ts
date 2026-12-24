"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { fetchCostProductRmUsages } from "@/services/finance/cost-product-rm-usage-api"
import type { ListCostProductRmUsagesParams } from "@/types/finance/cost-product-rm-usage"
import {
  getMbLink,
  relinkMb,
  previewProductEtl,
  applyProductEtl,
  type PreviewProductEtlInput,
  type ApplyProductEtlInput,
} from "@/services/finance/cost-product-master-mb-api"
import {
  type CreateCostProductMasterPayload,
  type ListCostProductMastersParams,
  type UpdateCostProductMasterPayload,
  normalizeCostProductMaster,
} from "@/types/finance/cost-product-master"

const KEYS = {
  all: ["finance", "cost-product-master"] as const,
  list: (params: ListCostProductMastersParams) => ["finance", "cost-product-master", "list", params] as const,
  detail: (id: number) => ["finance", "cost-product-master", "detail", id] as const,
  rmUsages: (id: number, params: ListCostProductRmUsagesParams) =>
    ["finance", "cost-product-master", "rm-usages", id, params] as const,
}

const CPP_KEY = ["finance", "cost-product-parameter"] as const

async function fetchList(params: ListCostProductMastersParams) {
  const qs = new URLSearchParams()
  // Trimmed like filterToSyncScope, so the sync scope always equals the list.
  const search = params.search?.trim()
  if (search) qs.set("search", search)
  if (params.productTypeId) qs.set("productTypeId", String(params.productTypeId))
  if (params.productTypeIds && params.productTypeIds.length > 0) {
    qs.set("productTypeIds", params.productTypeIds.join(","))
  }
  if (params.shadeCode) qs.set("shadeCode", params.shadeCode)
  if (params.shadeCodes?.length) qs.set("shadeCodes", params.shadeCodes.join(","))
  if (params.rmGroupCodes?.length) qs.set("rmGroupCodes", params.rmGroupCodes.join(","))
  if (params.activeFilter) qs.set("activeFilter", params.activeFilter)
  if (params.sortBy) qs.set("sortBy", params.sortBy)
  if (params.sortOrder) qs.set("sortOrder", params.sortOrder)
  if (params.page) qs.set("page", String(params.page))
  if (params.pageSize) qs.set("pageSize", String(params.pageSize))
  const res = await fetch(`/api/v1/finance/cost-product-masters?${qs.toString()}`)
  const json = await res.json()
  return {
    items: ((json.data as unknown[]) || []).map((r) =>
      normalizeCostProductMaster(r as Parameters<typeof normalizeCostProductMaster>[0]),
    ),
    pagination: json.pagination,
    base: json.base,
  }
}

export function useCostProductRmUsages(productSysId: number | undefined, params: ListCostProductRmUsagesParams) {
  return useQuery({
    queryKey: KEYS.rmUsages(productSysId ?? 0, params),
    enabled: !!productSysId,
    queryFn: () => fetchCostProductRmUsages(productSysId as number, params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
}

export function useCostProductMasters(params: ListCostProductMastersParams) {
  return useQuery({
    queryKey: KEYS.list(params),
    queryFn: () => fetchList(params),
    staleTime: 30_000,
  })
}

async function fetchPMCount(activeFilter: "" | "active" | "inactive"): Promise<number> {
  const res = await fetchList({ page: 1, pageSize: 1, activeFilter } as ListCostProductMastersParams)
  return Number(res.pagination?.totalItems ?? 0)
}

export interface ProductMasterCounts {
  total: number
  active: number
  inactive: number
}

// useCostProductMasterCounts powers the list-page KPI widgets.
export function useCostProductMasterCounts() {
  return useQuery({
    queryKey: [...KEYS.all, "counts"] as const,
    queryFn: async (): Promise<ProductMasterCounts> => {
      const [total, active, inactive] = await Promise.all([
        fetchPMCount(""),
        fetchPMCount("active"),
        fetchPMCount("inactive"),
      ])
      return { total, active, inactive }
    },
    staleTime: 30_000,
  })
}

export function useCostProductMaster(productSysId: number | undefined) {
  return useQuery({
    queryKey: KEYS.detail(productSysId ?? 0),
    queryFn: async () => {
      if (!productSysId) return null
      const res = await fetch(`/api/v1/finance/cost-product-masters/${productSysId}`)
      const json = await res.json()
      return json.data ? normalizeCostProductMaster(json.data) : null
    },
    enabled: !!productSysId,
  })
}

export function useCreateCostProductMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateCostProductMasterPayload) => {
      const res = await fetch("/api/v1/finance/cost-product-masters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!json.base?.isSuccess) throw new Error(json.base?.message || "Failed")
      return normalizeCostProductMaster(json.data)
    },
    onSuccess: (p) => {
      toast.success(`Product ${p.productCode} created`)
      qc.invalidateQueries({ queryKey: KEYS.all })
      // Backend auto-attaches MB source params from the shade on create.
      qc.invalidateQueries({ queryKey: CPP_KEY })
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useUpdateCostProductMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { productSysId: number } & UpdateCostProductMasterPayload) => {
      const { productSysId, ...payload } = input
      const res = await fetch(`/api/v1/finance/cost-product-masters/${productSysId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!json.base?.isSuccess) throw new Error(json.base?.message || "Failed")
      return normalizeCostProductMaster(json.data)
    },
    onSuccess: () => {
      toast.success("Product updated")
      qc.invalidateQueries({ queryKey: KEYS.all })
      // Shade change may auto-attach/fill MB_SP_CODE etc.
      qc.invalidateQueries({ queryKey: CPP_KEY })
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeactivateCostProductMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (productSysId: number) => {
      const res = await fetch(`/api/v1/finance/cost-product-masters/${productSysId}/deactivate`, { method: "POST" })
      const json = await res.json()
      if (!json.base?.isSuccess) throw new Error(json.base?.message || "Failed")
      return true
    },
    onSuccess: () => {
      toast.success("Product deactivated")
      qc.invalidateQueries({ queryKey: KEYS.all })
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useDeleteCostProductMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (productSysId: number) => {
      const res = await fetch(`/api/v1/finance/cost-product-masters/${productSysId}/delete`, { method: "POST" })
      const json = await res.json()
      if (!json.base?.isSuccess) throw new Error(json.base?.message || "Failed")
      return true
    },
    onSuccess: () => {
      toast.success("Product deleted")
      qc.invalidateQueries({ queryKey: KEYS.all })
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useUnlockCostProductMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { productSysId: number; reason: string }) => {
      const res = await fetch(`/api/v1/finance/cost-product-masters/${input.productSysId}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: input.reason }),
      })
      const json = await res.json()
      if (!json.base?.isSuccess) throw new Error(json.base?.message || "Failed")
      return normalizeCostProductMaster(json.data)
    },
    onSuccess: () => {
      toast.success("Product unlocked for 24 hours")
      qc.invalidateQueries({ queryKey: KEYS.all })
    },
    onError: (e: Error) => toast.error(e.message),
  })
}

export const costProductMasterKeys = KEYS

// ============================================================================
// P7 — MB spin link + Oracle ETL
// ============================================================================

/** Resolved MB spin link for a product (read; permission finance.product.route.view). */
export function useCostProductMbLink(productSysId: number | undefined) {
  return useQuery({
    queryKey: [...KEYS.all, "mb-link", productSysId ?? 0] as const,
    queryFn: () => getMbLink(productSysId as number),
    enabled: !!productSysId,
  })
}

/** Forces MB autofill re-link for a product (permission finance.product.route.update). */
export function useRelinkCostProductMb() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (productSysId: number) => relinkMb(productSysId),
    onSuccess: (_, productSysId) => {
      qc.invalidateQueries({ queryKey: [...KEYS.all, "mb-link", productSysId] })
      qc.invalidateQueries({ queryKey: KEYS.detail(productSysId) })
      qc.invalidateQueries({ queryKey: CPP_KEY })
      toast.success("MB re-linked")
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to re-link MB")
    },
  })
}

/** Oracle legacy product preview (read-only). Errors surface as EtlError to the caller. */
export function usePreviewProductEtl() {
  return useMutation({
    mutationFn: (input: PreviewProductEtlInput) => previewProductEtl(input),
  })
}

/** Applies selected rows of a preview run (permission finance.product.master.sync). */
export function useApplyProductEtl() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ApplyProductEtlInput) => applyProductEtl(input),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: KEYS.all })
      toast.success(`Oracle ETL applied: ${result.inserted} inserted, ${result.skipped} skipped, ${result.failed} failed`)
    },
  })
}
