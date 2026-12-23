// Helpers mapping product-master list state to a LookupSyncScope.
import type { LookupSyncScope } from "@/types/finance/lookup-sync"
import type { ListCostProductMastersParams } from "@/types/finance/cost-product-master"

/** Scope for syncing an explicit set of products. */
export function productIdsScope(productSysIds: number[]): LookupSyncScope {
  return { productIds: { productSysIds } }
}

/**
 * Scope matching the current product-master list filters (same semantics as the list
 * query: productTypeIds is the union of productTypeId + productTypeIds; empty values omitted).
 */
export function filterToSyncScope(f: ListCostProductMastersParams): LookupSyncScope {
  const types = new Set<number>(f.productTypeIds ?? [])
  if (f.productTypeId) types.add(f.productTypeId)
  const filter: Extract<LookupSyncScope, { filter: unknown }>["filter"] = {}
  const search = f.search?.trim()
  if (search) filter.search = search
  if (types.size > 0) filter.productTypeIds = [...types]
  if (f.shadeCode) filter.shadeCode = f.shadeCode
  // Every list filter must be here: a dropped one syncs more products than shown.
  if (f.shadeCodes?.length) filter.shadeCodes = f.shadeCodes
  if (f.rmGroupCodes?.length) filter.rmGroupCodes = f.rmGroupCodes
  if (f.activeFilter) filter.activeFilter = f.activeFilter
  return { filter }
}
