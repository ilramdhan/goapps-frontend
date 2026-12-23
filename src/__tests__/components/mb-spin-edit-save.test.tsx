/**
 * MBSpinFormDialog edit mode: what reaches the update RPC, and what the user is
 * told when the form cannot be saved.
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const updateMutateAsync = vi.fn()
const toastError = vi.fn()
// SCALE stub: always answers 2.34567 so rounding to 4 decimals is observable.
const calculate = vi.fn((_payload: unknown, opts: { onSuccess: (out: unknown) => void }) =>
  opts.onSuccess({ factorAvailable: true, resultLdr: 2.34567 })
)

vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }))
vi.mock("@/hooks/finance/use-mb-dozing", () => ({
  usePreviewDozingImpact: () => ({ mutate: vi.fn(), data: undefined, isPending: false, isError: false }),
  useCalculateDozing: () => ({ mutate: calculate }),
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

async function changeDenier() {
  const input = screen.getByLabelText("Denier")
  await userEvent.clear(input)
  await userEvent.type(input, "300")
  await waitFor(() => expect(screen.getByTestId("ldr-recalc-panel").textContent).toMatch(/(2\.3457|2\.8457)%/))
}

const locked = { mbsLdrIsActual: true, mbsRunLdrPct: 3.5 }

describe("MBSpinFormDialog LDR recalculation", () => {
  it("blocks a locked spin until a choice is made", async () => {
    renderSpin(locked)
    await changeDenier()
    expect(screen.getAllByRole("radio").every((r) => r.getAttribute("aria-checked") === "false")).toBe(true)
    await save()
    expect(await screen.findByText("Choose one of the two options before saving.")).toBeTruthy()
    expect(updateMutateAsync).not.toHaveBeenCalled()
  })

  it("sends the scaled run LDR when recalculating a locked spin", async () => {
    renderSpin(locked)
    await changeDenier()
    expect(screen.getByTestId("ldr-recalc-panel").textContent).toContain("LDR: 3.5% → 2.3457%")
    await userEvent.click(screen.getByLabelText("Recalculate and keep locked"))
    await save()
    expect(await sentPayload()).toMatchObject({ mbsDenier: 300, mbsRunLdrPct: 2.3457, mbsLdrLockActual: true })
  })

  it("includes the adjustment when recalculating a locked spin without a run LDR", async () => {
    renderSpin({ mbsLdrIsActual: true, mbsLdrCalculatedPct: 3, mbsLdrAdjustmentPct: 0.5 })
    await changeDenier()
    expect(screen.getByTestId("ldr-recalc-panel").textContent).toContain("LDR: 3.5% → 2.8457%")
    await userEvent.click(screen.getByLabelText("Recalculate and keep locked"))
    await save()
    expect((await sentPayload()).mbsRunLdrPct).toBe(2.8457)
  })

  it("sends the stored run LDR when keeping a locked spin", async () => {
    renderSpin(locked)
    await changeDenier()
    await userEvent.click(screen.getByLabelText("Save without changing LDR"))
    await save()
    expect(await sentPayload()).toMatchObject({ mbsDenier: 300, mbsRunLdrPct: 3.5 })
  })

  it("leaves the rescale to the server on an unlocked spin", async () => {
    renderSpin({ mbsRunLdrPct: 3.5 })
    await changeDenier()
    expect(screen.queryByRole("radio")).toBeNull()
    await save()
    expect(await sentPayload()).toMatchObject({ mbsDenier: 300, mbsRunLdrPct: 3.5, mbsLdrLockActual: false })
  })

  it("does not ask on a locked spin without any LDR", async () => {
    renderSpin({ mbsLdrIsActual: true })
    await userEvent.type(screen.getByLabelText("Denier"), "0")
    expect(screen.getByTestId("ldr-recalc-panel").textContent).toContain("no LDR")
    expect(screen.queryByRole("radio")).toBeNull()
  })
})
