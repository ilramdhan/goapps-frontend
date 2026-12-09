// Calls /api/v1/finance/cost-product-masters/{productSysId}/rm-usages BFF route.
import {
  type CostProductRmUsageList,
  type ListCostProductRmUsagesParams,
  normalizeCostProductRmUsageList,
} from "@/types/finance/cost-product-rm-usage"

export async function fetchCostProductRmUsages(
  productSysId: number,
  params: ListCostProductRmUsagesParams,
): Promise<CostProductRmUsageList> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    includeInactive: String(params.includeInactive),
  })
  if (params.search) qs.set("search", params.search)
  const res = await fetch(`/api/v1/finance/cost-product-masters/${productSysId}/rm-usages?${qs}`, {
    credentials: "include",
  })
  const json = (await res.json()) as { base?: { isSuccess?: boolean; message?: string } } & Record<string, unknown>
  if (!json.base?.isSuccess) throw new Error(json.base?.message || "Gagal memuat penggunaan sebagai RM")
  return normalizeCostProductRmUsageList(json)
}
