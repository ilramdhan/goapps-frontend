import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

const copyProductParams = vi.fn()
const deleteCostProductMaster = vi.fn()

vi.mock("@/lib/grpc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/grpc")>()
  return {
    ...actual,
    createMetadataFromRequest: () => ({}),
    getCostProductMasterClient: () => ({ copyProductParams, deleteCostProductMaster }),
  }
})

import { POST as copy } from "@/app/api/v1/finance/cost-product-masters/[productSysId]/copy-params/route"
import { POST as remove } from "@/app/api/v1/finance/cost-product-masters/[productSysId]/delete/route"

const ctx = (productSysId: string) => ({ params: Promise.resolve({ productSysId }) })
const req = (body?: unknown) =>
  new NextRequest("http://x/api", { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) })
const ok = { isSuccess: true, statusCode: "200" }

beforeEach(() => {
  copyProductParams.mockReset()
  deleteCostProductMaster.mockReset()
})

describe("POST copy-params", () => {
  it("sends numeric ids and returns the counts", async () => {
    copyProductParams.mockResolvedValue({ base: ok, applicableCount: 3, valueCount: 2, skippedParamCodes: ["ORION_ITEM"] })
    const res = await copy(req({ sourceProductSysId: 7 }), ctx("5"))
    expect(copyProductParams.mock.calls[0][0]).toEqual({ productSysId: 5, sourceProductSysId: 7 })
    expect(await res.json()).toEqual({ base: ok, applicableCount: 3, valueCount: 2, skippedParamCodes: ["ORION_ITEM"] })
  })

  it.each([
    ["abc", { sourceProductSysId: 7 }],
    ["0", { sourceProductSysId: 7 }],
    ["5", { sourceProductSysId: -1 }],
    ["5", { sourceProductSysId: 1.5 }],
    ["5", {}],
    ["5", undefined],
  ])("rejects target %s with body %o", async (id, body) => {
    const res = await copy(req(body), ctx(id))
    expect(res.status).toBe(400)
    expect((await res.json()).base).toMatchObject({ isSuccess: false, statusCode: "400" })
    expect(copyProductParams).not.toHaveBeenCalled()
  })
})

describe("POST delete", () => {
  it("deletes by numeric id", async () => {
    deleteCostProductMaster.mockResolvedValue({ base: ok })
    const res = await remove(req(), ctx("5"))
    expect(deleteCostProductMaster.mock.calls[0][0]).toEqual({ productSysId: 5 })
    expect(await res.json()).toEqual({ base: ok })
  })

  it("passes the backend refusal message through", async () => {
    deleteCostProductMaster.mockRejectedValue({ code: 9, details: "product already costed" })
    const res = await remove(req(), ctx("5"))
    expect(res.status).toBe(400)
    expect((await res.json()).base.message).toBe("product already costed")
  })

  it("rejects a non-numeric id", async () => {
    const res = await remove(req(), ctx("x"))
    expect(res.status).toBe(400)
    expect(deleteCostProductMaster).not.toHaveBeenCalled()
  })
})
