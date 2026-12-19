import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const { std, cov, ackMutate, perm } = vi.hoisted(() => ({ std: vi.fn(), cov: vi.fn(), ackMutate: vi.fn(), perm: { allow: false } }))
vi.mock("@/lib/hooks/use-permission", () => ({ usePermission: () => ({ hasPermission: () => perm.allow }) }))
vi.mock("@/hooks/finance/use-erp-integration", () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useErpStdCost: std,
    useErpCoverage: cov,
    useErpLinkReport: () => ({ data: { items: [] } }),
    useExportErpCoverage: mutation,
    useCreateErpProductFromDemand: mutation,
    useExportErpManualSample: mutation,
    useErpCurrencySanity: () => ({ data: undefined }),
    useAckErpWarnings: () => ({ mutate: ackMutate, isPending: false }),
  }
})
vi.mock("@/components/finance/erp-integration/detail/erp-currency-sanity-card", () => ({ ErpCurrencySanityCard: () => null }))

import { StdCostTab } from "@/components/finance/erp-integration/detail/tabs/std-cost-tab"
import { CoverageTab } from "@/components/finance/erp-integration/detail/tabs/coverage-tab"
import { OverviewTab } from "@/components/finance/erp-integration/detail/tabs/overview-tab"
import type { ErpBatch } from "@/types/finance/erp-integration"

const pagination = { currentPage: 1, pageSize: 10, totalItems: 95, totalPages: 10 }
const stdRow = (o = {}) => ({ id: 1, erpItemCode: "A", basis: "COST", source: "GOAPPS_AX", deriveStatus: "OK", reconStatus: "", stdCost: "1", oracleStdCost: "", diff: "", ...o })

beforeEach(() => {
  std.mockReset()
  cov.mockReset()
})

describe("StdCostTab", () => {
  it("sends page params, goes to next page, hides empty Oracle/Diff", () => {
    std.mockReturnValue({ data: { items: [stdRow()], pagination } })
    render(<StdCostTab batchId={3} />)
    expect(std).toHaveBeenLastCalledWith(3, { page: 1, pageSize: 10 })
    expect(screen.queryByText("Oracle")).toBeNull()
    expect(screen.getByText(/Oracle\/Diff are filled after push/)).toBeInTheDocument()
    fireEvent.click(screen.getByTitle("Next page"))
    expect(std).toHaveBeenLastCalledWith(3, { page: 2, pageSize: 10 })
  })
  it("shows Oracle/Diff when a row has them", () => {
    std.mockReturnValue({ data: { items: [stdRow({ oracleStdCost: "2", diff: "1" })], pagination } })
    render(<StdCostTab batchId={3} />)
    expect(screen.getByText("Oracle")).toBeInTheDocument()
  })
})

describe("StdCostTab calculation detail", () => {
  const base = { itemName: "Item A", chpCost: "1.17619", chpConKg: "1", axConvCost: "0.36425", valueLoss: "0.1", sellingPrice: "2", axCost: "1.5", prodValueLoss: "0.04044", issues: ["bad thing"], productSysId: 9, legacyRate: "1.5", legacyDelta: "0.04", legacyDeltaPct: "2.67", qtyKg: "1000", backtestClass: "DIFF" }
  const open = (o: object) => {
    std.mockReturnValue({ data: { items: [stdRow({ ...base, ...o })], pagination } })
    render(<StdCostTab batchId={3} period="202601" />)
    fireEvent.keyDown(screen.getByText("A").closest("tr")!, { key: "Enter" })
    return screen.getByTestId("std-formula").textContent
  }
  it("AX formula", () => {
    expect(open({ stdCost: "1.54044" })).toContain("R5(1.17619 × 1 + 0.36425) = 1.54044")
    expect(screen.getByText("GoApps cost result").getAttribute("href")).toBe("/finance/cost-results/9/202601/ACTUAL")
    expect(screen.getByText("bad thing")).toBeInTheDocument()
  })
  it("derived COST formula", () => {
    expect(open({ source: "GOAPPS_DERIVED", stdCost: "1.44044" })).toContain("R5(axConvCost − valueLoss) = R5(0.36425 − 0.10000) = 0.26425")
  })
  it("derived SP formula", () => {
    expect(open({ source: "GOAPPS_DERIVED", basis: "SPPTY", stdCost: "1.90000" })).toContain("R5(2.00000 − 0.10000) = 1.90000")
  })
  it("MB formula", () => {
    expect(open({ source: "GOAPPS_MB", stdCost: "1.5" })).toContain("MB costing (axCost) = 1.50000")
  })
  it("sends search and backtest params", async () => {
    std.mockReturnValue({ data: { items: [], pagination } })
    render(<StdCostTab batchId={3} />)
    fireEvent.change(screen.getByLabelText("Search item"), { target: { value: "abc" } })
    await waitFor(() => expect(std).toHaveBeenLastCalledWith(3, { page: 1, pageSize: 10, search: "abc" }))
  })
})

describe("CoverageTab", () => {
  it("resets to page 1 when the filter changes", () => {
    cov.mockReturnValue({ data: { items: [], pagination } })
    render(<CoverageTab batchId={3} period="202601" />)
    fireEvent.click(screen.getByTitle("Next page"))
    expect(cov).toHaveBeenLastCalledWith(3, { page: 2, pageSize: 10 })
    fireEvent.click(screen.getByRole("button", { name: "NO_COST" }))
    expect(cov).toHaveBeenLastCalledWith(3, { status: "NO_COST", page: 1, pageSize: 10 })
  })
})

describe("OverviewTab", () => {
  const summary = {
    coverage: { all_ok: false, combos: 1200, counts: { OK: 1100, NO_MAPPING: 100 }, qty_kg: 5000.5, blocking: 100, run_at: "2026-12-01T03:00:00Z" },
    validate: { rows: 3, errors: 0, issues: ["V-08w a", "V-08w b", "V-09 c"] },
    other: { nested: { x: 1 }, flag: true },
  }
  it("renders sections, not raw JSON", () => {
    const b = { batchId: 1, period: "202601", summaryJson: JSON.stringify(summary) } as ErpBatch
    const { container } = render(<OverviewTab batch={b} />)
    expect(screen.getByText("Coverage")).toBeInTheDocument()
    expect(screen.getByText("1,200")).toBeInTheDocument()
    expect(screen.getByText("NO_MAPPING: 100")).toBeInTheDocument()
    expect(screen.getByText("V-08w: 2")).toBeInTheDocument()
    expect(container.textContent).not.toContain("{")
    fireEvent.click(screen.getByRole("button", { name: /3 issue/ }))
    expect(screen.getByText("V-09 c")).toBeInTheDocument()
  })
})

describe("OverviewTab ack warnings", () => {
  const validate = { rows: 3, errors: 0, warnings: 100, needs_ack: true, acked: false, warning_set_hash: "h1", issues: [] }
  const batch = (v: object, mode = "LIVE") => ({ batchId: 5, period: "202611", mode, summaryJson: JSON.stringify({ validate: v }) }) as ErpBatch
  beforeEach(() => {
    ackMutate.mockReset()
    perm.allow = true
  })
  afterEach(() => {
    perm.allow = false
  })
  it("acks with the validate warning_set_hash after confirm", async () => {
    render(<OverviewTab batch={batch(validate)} />)
    fireEvent.click(screen.getByRole("button", { name: /Acknowledge 100 warning/ }))
    fireEvent.click(await screen.findByRole("button", { name: "Acknowledge" }))
    expect(ackMutate).toHaveBeenCalledWith({ batchId: 5, body: { warningSetHash: "h1" } }, expect.anything())
  })
  it("hides the button when acked, not needed, SHADOW or no permission", () => {
    const { rerender } = render(<OverviewTab batch={batch({ ...validate, acked: true })} />)
    expect(screen.queryByRole("button", { name: /Acknowledge 100/ })).toBeNull()
    rerender(<OverviewTab batch={batch({ ...validate, needs_ack: false })} />)
    expect(screen.queryByRole("button", { name: /Acknowledge 100/ })).toBeNull()
    rerender(<OverviewTab batch={batch(validate, "SHADOW")} />)
    expect(screen.queryByRole("button", { name: /Acknowledge 100/ })).toBeNull()
    perm.allow = false
    rerender(<OverviewTab batch={batch(validate)} />)
    expect(screen.queryByRole("button", { name: /Acknowledge 100/ })).toBeNull()
  })
})
