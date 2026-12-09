import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor } from "@/__tests__/utils"

const hook = vi.fn()
vi.mock("@/hooks/finance/use-cost-product-master", () => ({
  useCostProductRmUsages: (...a: unknown[]) => hook(...a),
}))

import { ProductRmUsageTab } from "@/components/finance/cost-product-master/product-rm-usage-tab"

const row = {
  parentProductSysId: 9, parentProductCode: "PAR9", parentProductName: "Parent", parentProductTypeCode: "MEL",
  parentProductTypeName: "Melange", parentShadeCode: "S1", parentErpItemCode: "ORI1", parentIsActive: true,
  ratio: 0.4, routeHeadId: 3, routingStatus: "COMPLETE", routingVersion: 2,
}
const page = (items: unknown[]) => ({
  data: { items, pagination: { currentPage: 1, pageSize: 20, totalItems: items.length, totalPages: 1 } },
  isLoading: false, error: null,
})

describe("ProductRmUsageTab", () => {
  beforeEach(() => hook.mockReset())

  it("renders rows with link to parent", () => {
    hook.mockReturnValue(page([row]))
    render(<ProductRmUsageTab productSysId={5} />)
    expect(screen.getByRole("link", { name: "PAR9" })).toHaveAttribute("href", "/finance/product-master/9")
    expect(screen.getByText("Complete")).toBeInTheDocument()
    expect(screen.getByText("v2")).toBeInTheDocument()
    expect(screen.getByText("40%")).toBeInTheDocument()
  })

  it("shows empty state", () => {
    hook.mockReturnValue(page([]))
    render(<ProductRmUsageTab productSysId={5} />)
    expect(screen.getByText("Not used as RM")).toBeInTheDocument()
  })

  it("toggle include inactive refetches with new params and page 1", async () => {
    hook.mockReturnValue(page([row]))
    render(<ProductRmUsageTab productSysId={5} />)
    expect(hook).toHaveBeenLastCalledWith(5, { page: 1, pageSize: 20, search: "", includeInactive: false })
    fireEvent.click(screen.getByRole("switch", { name: "Include inactive" }))
    await waitFor(() =>
      expect(hook).toHaveBeenLastCalledWith(5, { page: 1, pageSize: 20, search: "", includeInactive: true }),
    )
  })
})
