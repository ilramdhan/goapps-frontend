import { render, screen } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"

const { rep } = vi.hoisted(() => ({ rep: vi.fn() }))
vi.mock("@/lib/hooks/use-permission", () => ({ usePermission: () => ({ hasPermission: () => true }) }))
vi.mock("@/hooks/finance/use-erp-integration", () => ({
  useErpAdjControlReport: rep,
  useExportErpAdjControlReport: () => ({ mutate: vi.fn(), isPending: false }),
}))

import { AdjControlTab } from "@/components/finance/erp-integration/detail/tabs/adj-control-tab"
import { normalizeErpAdjControlReport } from "@/types/finance/erp-integration"

const totals = { rowCount: 2, qtyKg: "1500", oldValue: "100", newValue: "120", delta: "20", notCoveredCount: 1, rateGt20Count: 0, postedCount: 1 }
const row = (o = {}) => ({ txnCode: "T1", itemCode: "ITM1", itemName: "Item One", grade1: "A", grade2: "B", itemCount: 3, qtyKg: "1000", oldMinRate: "1.1", oldMaxRate: "1.2", oldValue: "100", newRate: "1.23456", newValue: "123", delta: "23", flags: [], ...o })

describe("normalizeErpAdjControlReport", () => {
  it("handles camelCase and snake_case", () => {
    const r = normalizeErpAdjControlReport({ data: [{ txn_code: "T", item_code: "I", qty_kg: "5", new_rate: "", flags: ["POSTED"] }], totals: { row_count: 1, not_covered_count: 2 } })
    expect(r.rows[0]).toMatchObject({ txnCode: "T", itemCode: "I", qtyKg: "5", newRate: "", flags: ["POSTED"] })
    expect(r.totals).toMatchObject({ rowCount: 1, notCoveredCount: 2, qtyKg: "" })
    expect(normalizeErpAdjControlReport(null)).toEqual({ rows: [], totals: expect.objectContaining({ rowCount: 0 }) })
  })
})

describe("AdjControlTab", () => {
  it("renders totals, flags and rates", () => {
    rep.mockReturnValue({ data: { rows: [row({ flags: ["NOT_COVERED", "POSTED"], newRate: "" }), row({ txnCode: "T2" })], totals } })
    render(<AdjControlTab batchId={3} />)
    expect(rep).toHaveBeenLastCalledWith(3, undefined)
    expect(screen.getByTestId("adj-control-totals")).toHaveTextContent("NOT_COVERED")
    expect(screen.getAllByText("NOT_COVERED").length).toBeGreaterThan(1) // card + badge
    expect(screen.getByText("POSTED", { selector: "[data-slot=badge]" })).toBeInTheDocument()
    expect(screen.getByText("1,23456")).toBeInTheDocument()
    expect(screen.getByText("Export XLSX")).toBeInTheDocument()
    expect(screen.getByText(/Validasi sebelum menjalankan VALUATE/)).toBeInTheDocument()
  })
  it("shows empty state", () => {
    rep.mockReturnValue({ data: { rows: [], totals: { ...totals, rowCount: 0 } } })
    render(<AdjControlTab batchId={3} />)
    expect(screen.getByText("Tidak ada data")).toBeInTheDocument()
  })
})
