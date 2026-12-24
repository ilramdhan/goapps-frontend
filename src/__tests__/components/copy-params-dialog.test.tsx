import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const mutateAsync = vi.fn().mockResolvedValue({ valueCount: 1, skippedParamCodes: [] })
let isPending = false
vi.mock("@/hooks/finance/use-copy-product-params", () => ({
  useCopyProductParams: () => ({ mutateAsync, isPending }),
}))

// Stub picker: one button for another product, one for the current product.
vi.mock("@/components/finance/comboboxes/product-master-combobox", () => ({
  ProductMasterCombobox: ({ onChange }: { onChange: (id: number) => void }) => (
    <>
      <button type="button" onClick={() => onChange(7)}>pick other</button>
      <button type="button" onClick={() => onChange(5)}>pick current</button>
    </>
  ),
}))

import { CopyParamsDialog } from "@/components/finance/cost-product-master/copy-params-dialog"

const confirm = () => screen.getByRole("button", { name: "Copy parameters" })

beforeEach(() => {
  mutateAsync.mockClear()
  isPending = false
})

describe("CopyParamsDialog confirm rules", () => {
  it("stays disabled until a source other than the current product is chosen", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<CopyParamsDialog productSysId={5} onOpenChange={onOpenChange} />)
    expect(confirm()).toBeDisabled()
    await user.click(screen.getByText("pick current"))
    expect(confirm()).toBeDisabled()
    await user.click(screen.getByText("pick other"))
    await user.click(confirm())
    expect(mutateAsync).toHaveBeenCalledWith({ productSysId: 5, sourceProductSysId: 7 })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("is disabled while pending", async () => {
    isPending = true
    const user = userEvent.setup()
    render(<CopyParamsDialog productSysId={5} onOpenChange={vi.fn()} />)
    await user.click(screen.getByText("pick other"))
    expect(confirm()).toBeDisabled()
  })
})
