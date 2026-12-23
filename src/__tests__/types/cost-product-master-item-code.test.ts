import { describe, it, expect } from "vitest"

import { normalizeCostProductMaster } from "@/types/finance/cost-product-master"

describe("normalizeCostProductMaster itemCode", () => {
  it("reads camelCase and snake_case, defaults to empty", () => {
    expect(normalizeCostProductMaster({ itemCode: "A1" }).itemCode).toBe("A1")
    expect(normalizeCostProductMaster({ item_code: "B2" }).itemCode).toBe("B2")
    expect(normalizeCostProductMaster({ erpItemCode: "ERP" }).itemCode).toBe("")
  })
})
