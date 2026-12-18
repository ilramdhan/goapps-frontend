/**
 * fetchAllTqmSampleLookups pages until every value of the category is loaded
 * (Q011 END_USE has 235 values; the backend caps pageSize at 100).
 */
import { describe, it, expect, vi, beforeEach } from "vitest"

const get = vi.fn()
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  apiClient: { get: (...a: unknown[]) => get(...a) },
}))

import { fetchAllTqmSampleLookups, lookupLabel } from "@/hooks/finance/use-tqm-sample-master"

describe("lookupLabel", () => {
  const list = [{ code: "SHADE_CARD", name: "Kirim Shade Card" }, { code: "NO_NAME", name: "" }]
  it("shows the lookup name for a code", () => expect(lookupLabel(list, "SHADE_CARD")).toBe("Kirim Shade Card"))
  it("falls back to the code when the name is empty or the code is unknown", () => {
    expect(lookupLabel(list, "NO_NAME")).toBe("NO_NAME")
    expect(lookupLabel(list, "GONE")).toBe("GONE")
  })
  it("keeps an empty code empty", () => expect(lookupLabel(list, "")).toBe(""))
})

function page(from: number, n: number, total: number) {
  return {
    base: { isSuccess: true, statusCode: "200", message: "" },
    data: Array.from({ length: n }, (_, i) => ({ code: `C${from + i}` })),
    pagination: { currentPage: 1, pageSize: 100, totalItems: String(total), totalPages: Math.ceil(total / 100) },
  }
}

describe("fetchAllTqmSampleLookups", () => {
  beforeEach(() => get.mockReset())

  it("loads all 235 values over three pages", async () => {
    get.mockResolvedValueOnce(page(0, 100, 235)).mockResolvedValueOnce(page(100, 100, 235)).mockResolvedValueOnce(page(200, 35, 235))
    const all = await fetchAllTqmSampleLookups("END_USE", true)
    expect(all).toHaveLength(235)
    expect(all[234].code).toBe("C234")
    expect(get).toHaveBeenCalledTimes(3)
    expect(get.mock.calls[2][0]).toContain("page=3")
    expect(get.mock.calls[0][0]).toContain("category=END_USE")
  })

  it("stops after one request when the category fits a page", async () => {
    get.mockResolvedValueOnce(page(0, 78, 78))
    expect(await fetchAllTqmSampleLookups("COURIER", true)).toHaveLength(78)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it("stops on an exact multiple of the page size", async () => {
    get.mockResolvedValueOnce(page(0, 100, 100))
    expect(await fetchAllTqmSampleLookups("X", true)).toHaveLength(100)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it("throws on an unsuccessful base", async () => {
    get.mockResolvedValueOnce({ base: { isSuccess: false, message: "denied" }, data: [] })
    await expect(fetchAllTqmSampleLookups("X", true)).rejects.toThrow("denied")
  })
})
