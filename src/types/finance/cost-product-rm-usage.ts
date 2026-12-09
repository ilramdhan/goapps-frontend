// Parent products whose routing uses a given product as RM ("Used as RM" tab).

export interface CostProductRmUsage {
  parentProductSysId: number
  parentProductCode: string
  parentProductName: string
  parentProductTypeCode: string
  parentProductTypeName: string
  parentShadeCode: string
  parentErpItemCode: string
  parentIsActive: boolean
  ratio: number
  routeHeadId: number
  routingStatus: string
  routingVersion: number
}

export interface CostProductRmUsageList {
  items: CostProductRmUsage[]
  pagination: { currentPage: number; pageSize: number; totalItems: number; totalPages: number }
}

export interface ListCostProductRmUsagesParams {
  page: number
  pageSize: number
  search: string
  includeInactive: boolean
}

type Raw = Record<string, unknown>
const pick = (r: Raw, camel: string, snake: string) => r[camel] ?? r[snake]

export function normalizeCostProductRmUsage(r: Raw): CostProductRmUsage {
  return {
    parentProductSysId: Number(pick(r, "parentProductSysId", "parent_product_sys_id") ?? 0),
    parentProductCode: String(pick(r, "parentProductCode", "parent_product_code") ?? ""),
    parentProductName: String(pick(r, "parentProductName", "parent_product_name") ?? ""),
    parentProductTypeCode: String(pick(r, "parentProductTypeCode", "parent_product_type_code") ?? ""),
    parentProductTypeName: String(pick(r, "parentProductTypeName", "parent_product_type_name") ?? ""),
    parentShadeCode: String(pick(r, "parentShadeCode", "parent_shade_code") ?? ""),
    parentErpItemCode: String(pick(r, "parentErpItemCode", "parent_erp_item_code") ?? ""),
    parentIsActive: pick(r, "parentIsActive", "parent_is_active") === true,
    ratio: Number(r.ratio ?? 0),
    routeHeadId: Number(pick(r, "routeHeadId", "route_head_id") ?? 0),
    routingStatus: String(pick(r, "routingStatus", "routing_status") ?? ""),
    routingVersion: Number(pick(r, "routingVersion", "routing_version") ?? 0),
  }
}

export function normalizeCostProductRmUsageList(json: Raw): CostProductRmUsageList {
  const p = (json.pagination ?? {}) as Raw
  return {
    items: ((json.data as Raw[] | undefined) ?? []).map(normalizeCostProductRmUsage),
    pagination: {
      currentPage: Number(pick(p, "currentPage", "current_page") ?? 1),
      pageSize: Number(pick(p, "pageSize", "page_size") ?? 0),
      totalItems: Number(pick(p, "totalItems", "total_items") ?? 0),
      totalPages: Number(pick(p, "totalPages", "total_pages") ?? 0),
    },
  }
}
