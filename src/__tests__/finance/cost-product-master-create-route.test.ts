import { describe, it, expect, vi } from "vitest"
import { NextRequest } from "next/server"

const createCostProductMaster = vi.fn()

vi.mock("@/lib/grpc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/grpc")>()
  return { ...actual, createMetadataFromRequest: () => ({}), getCostProductMasterClient: () => ({ createCostProductMaster }) }
})

import { POST } from "@/app/api/v1/finance/cost-product-masters/route"

describe("POST /api/v1/finance/cost-product-masters", () => {
  it("fills omitted fields with proto defaults (minimal POY create)", async () => {
    createCostProductMaster.mockResolvedValue({ base: { isSuccess: true, statusCode: "200" }, data: {} })
    const req = new NextRequest("http://x/api/v1/finance/cost-product-masters", {
      method: "POST",
      body: JSON.stringify({ productTypeId: 2, productName: "POY 75/36", shadeCode: "S1", erpItemCode: "IT1" }),
    })
    const res = await POST(req)
    expect(res.status).toBe(200)
    const sent = createCostProductMaster.mock.calls[0][0]
    expect(sent.erpPrdPerDay).toBe("")
    expect(sent.gradeCode).toBe("")
    expect(sent.productName).toBe("POY 75/36")
    expect(sent.erpItemCode).toBe("IT1")
  })
})
