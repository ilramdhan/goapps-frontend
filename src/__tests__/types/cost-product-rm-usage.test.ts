import { describe, it, expect } from "vitest"
import { normalizeCostProductRmUsageList } from "@/types/finance/cost-product-rm-usage"

describe("normalizeCostProductRmUsageList", () => {
  it("handles snake_case rows and string totalItems", () => {
    const out = normalizeCostProductRmUsageList({
      data: [{ parent_product_sys_id: "7", parent_product_code: "P1", parent_is_active: true, ratio: 0.5, routing_version: 2 }],
      pagination: { currentPage: 1, pageSize: 20, totalItems: "123", totalPages: 7 },
    })
    expect(out.items[0]).toMatchObject({ parentProductSysId: 7, parentProductCode: "P1", parentIsActive: true, ratio: 0.5, routingVersion: 2 })
    expect(out.pagination.totalItems).toBe(123)
  })
})
