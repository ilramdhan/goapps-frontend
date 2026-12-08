import { render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach } from "vitest"

const { std, cov } = vi.hoisted(() => ({ std: vi.fn(), cov: vi.fn() }))
vi.mock("@/lib/hooks/use-permission", () => ({ usePermission: () => ({ hasPermission: () => false }) }))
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
