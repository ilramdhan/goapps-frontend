import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@/__tests__/utils"

vi.mock("@/hooks/finance/use-mb-dozing", () => ({
  usePreviewDozingImpact: () => ({
    mutate: vi.fn(),
    data: undefined,
    isPending: false,
    isError: false,
    error: null,
  }),
}))

import { MBDozingImpactPanel } from "@/components/finance/mb-spin/mb-dozing-impact-panel"

describe("MBDozingImpactPanel spinLabel", () => {
  it("renders the MB Spin line when spinLabel is given", () => {
    render(<MBDozingImpactPanel mbsId="abc" spinLabel="Spin A" />)
    expect(screen.getByText("MB Spin: Spin A")).toBeInTheDocument()
  })

  it("omits the line when spinLabel is absent", () => {
    render(<MBDozingImpactPanel mbsId="abc" />)
    expect(screen.queryByText(/MB Spin:/)).not.toBeInTheDocument()
  })
})
