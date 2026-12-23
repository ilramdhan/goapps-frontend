/**
 * MBSpinFormDialog edit mode: what reaches the update RPC, and what the user is
 * told when the form cannot be saved.
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const updateMutateAsync = vi.fn()
const toastError = vi.fn()

vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }))
vi.mock("@/hooks/finance/use-mb-dozing", () => ({
  usePreviewDozingImpact: () => ({ mutate: vi.fn(), data: undefined, isPending: false, isError: false }),
}))
vi.mock("@/hooks/finance/use-mb-spin", () => ({
  useCreateMBSpin: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateMBSpinWithCascade: () => ({ mutateAsync: updateMutateAsync, isPending: false }),
}))
vi.mock("@/hooks/finance/use-mb-head", () => ({ useMBHeads: () => ({ data: undefined, isLoading: false }) }))
vi.mock("@/hooks/finance/use-cost-product-master", () => ({
  useCostProductMasters: () => ({ data: undefined, isLoading: false }),
}))

import { MBSpinFormDialog } from "@/components/finance/mb-spin/mb-spin-form-dialog"

const base = {
  mbsId: "11111111-1111-1111-1111-111111111111",
  mbsMbhId: "22222222-2222-2222-2222-222222222222",
  mbsMgtName: "Sample spin",
  mbsDenier: 150,
  mbsFilament: 48,
  mbsIsActive: true,
  mbsLdrIsActual: false,
}

function renderSpin(extra: Record<string, unknown> = {}) {
  render(<MBSpinFormDialog open onOpenChange={() => {}} mbSpin={{ ...base, ...extra } as never} />)
}

const save = () => userEvent.click(screen.getByRole("button", { name: "Update" }))

async function sentPayload() {
  await waitFor(() => expect(updateMutateAsync).toHaveBeenCalled())
  return updateMutateAsync.mock.calls[0][0]
}

beforeEach(() => {
  vi.clearAllMocks()
  updateMutateAsync.mockResolvedValue({ spin: {}, impact: undefined })
})

describe("MBSpinFormDialog edit save", () => {
  it("names an invalid field in a toast instead of failing silently", async () => {
    renderSpin({ mbsMbCosting: "x".repeat(101) })
    await save()
    await waitFor(() => expect(toastError).toHaveBeenCalled())
    expect(toastError.mock.calls[0][1].description).toContain("MB Costing:")
    expect(updateMutateAsync).not.toHaveBeenCalled()
  })

  it("omits null dozing and an unchanged adjustment instead of sending 0", async () => {
    renderSpin({ mbsMbCosting: "x".repeat(100), mbsDozing: null, mbsLdrAdjustmentPct: 0.5 })
    await save()
    const payload = await sentPayload()
    expect(payload.mbsDozing).toBeUndefined()
    expect(payload.mbsCostRateMkt).toBeUndefined()
    expect(payload.mbsLdrPrsn).toBeUndefined()
    expect(payload.mbsRunLdrPct).toBeUndefined()
    expect(payload.mbsLdrAdjustmentPct).toBeUndefined()
  })

  it("rejects a cleared filament", async () => {
    renderSpin()
    await userEvent.clear(screen.getByLabelText("Filaments"))
    await save()
    await waitFor(() => expect(toastError).toHaveBeenCalled())
    expect(toastError.mock.calls[0][1].description).toContain("Filaments: Cannot be cleared")
    expect(updateMutateAsync).not.toHaveBeenCalled()
  })
})
