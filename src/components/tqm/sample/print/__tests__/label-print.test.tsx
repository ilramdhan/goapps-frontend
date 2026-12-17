import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { TqmSampleAdviceDetail, TqmSampleRequest } from "@/types/generated/finance/v1/tqm_sample_request"
import { TqmSampleShipment } from "@/types/generated/finance/v1/tqm_sample_shipment"

const request = TqmSampleRequest.fromPartial({
  requestId: 9, requestNo: "SMA/002/2026", customerName: "ACME",
  advice: TqmSampleAdviceDetail.fromPartial({ shipAddress: "Jl. Advice 5" }),
})
let shipment = TqmSampleShipment.fromPartial({ recipientName: "Budi", shipAddress: "", packageCount: 2, grossWeightKg: "12.5" })

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "9" }) }))
vi.mock("@/hooks/finance/use-tqm-sample-request", () => ({
  useTqmSampleRequest: () => ({ data: request, isLoading: false, isError: false }),
}))
vi.mock("@/hooks/finance/use-tqm-sample-shipment", () => ({
  useTqmSampleShipmentByRequest: () => ({ data: shipment, isLoading: false, isError: false }),
}))

import LabelPrintPage from "@/app/(dashboard)/tqm/sample/print/label/[id]/page"

describe("Shipping label print page", () => {
  it("shows the recipient and falls back to the advice ship address when the shipment address is blank", () => {
    render(<LabelPrintPage />)
    expect(screen.getByText("Budi")).toBeTruthy()
    expect(screen.getByText("Jl. Advice 5")).toBeTruthy()
    expect(document.title).toBe("Label SMA-002-2026")
  })

  it("prefers the shipment address when present", () => {
    shipment = TqmSampleShipment.fromPartial({ recipientName: "Budi", shipAddress: "Jl. Ship 1" })
    render(<LabelPrintPage />)
    expect(screen.getByText("Jl. Ship 1")).toBeTruthy()
    expect(screen.queryByText("Jl. Advice 5")).toBeNull()
  })
})
