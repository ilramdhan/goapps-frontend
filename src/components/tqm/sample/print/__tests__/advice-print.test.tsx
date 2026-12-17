import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { TqmSampleAdviceDetail, TqmSampleAdviceItem, TqmSampleRequest } from "@/types/generated/finance/v1/tqm_sample_request"
import { K7 } from "@/components/tqm/sample/request/advice-items-editor"

const request = TqmSampleRequest.fromPartial({
  requestId: 7, requestNo: "SMA/001", customerName: "ACME",
  advice: TqmSampleAdviceDetail.fromPartial({
    currencyCode: "USD", totalInvoice: "1234.5600", shipAddress: "Jl. Test 1",
    items: [
      TqmSampleAdviceItem.fromPartial({ itemId: 1, lineNo: 1, productName: "POY A", qty: "10", price: "5" }),
      TqmSampleAdviceItem.fromPartial({ itemId: 2, lineNo: 2, productName: "POY B", qty: "20", price: "7" }),
    ],
  }),
})

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "7" }) }))
vi.mock("@/hooks/finance/use-tqm-sample-request", () => ({
  useTqmSampleRequest: () => ({ data: request, isLoading: false, isError: false }),
}))

import AdvicePrintPage from "@/app/(dashboard)/tqm/sample/print/advice/[id]/page"

describe("Sample Advice print page", () => {
  it("shows both items, the grouped USD total and all 16 technical property labels", () => {
    render(<AdvicePrintPage />)
    expect(screen.getAllByText("POY A").length).toBeGreaterThan(0)
    expect(screen.getAllByText("POY B").length).toBeGreaterThan(0)
    expect(screen.getByText("USD 1,234.5600")).toBeTruthy()
    expect(K7).toHaveLength(16)
    for (const [, label] of K7) expect(screen.getByText(label)).toBeTruthy()
  })
})
