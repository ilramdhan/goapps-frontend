/**
 * P4-T5 (D6): the duplicate dialog must let the user override Name/Denier/
 * Filament before saving, instead of blindly cloning.
 *
 * Two things pinned here:
 *  - the Name field prefills as a SUFFIX ("<source> (copy)"), not a prefix
 *  - whatever the user edits the fields to is exactly what gets sent in the
 *    duplicate mutation payload (mbsMgtName/mbsDenier/mbsFilament)
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const duplicateMutateAsync = vi.fn().mockResolvedValue({ base: { isSuccess: true } })

vi.mock("@/hooks/finance/use-mb-spin", () => ({
  useDuplicateMBSpin: () => ({ mutateAsync: duplicateMutateAsync, isPending: false }),
}))

// P7-T3: live LDR preview reuses the existing CalculateDozing RPC via
// useCalculateDozing (mode=SCALE). The component calls `.mutate(payload, { onSuccess })`
// rather than `.mutateAsync`, so the mock must invoke `onSuccess` itself.
const calculatePreviewMutate = vi.fn(
  (
    _payload: unknown,
    opts?: { onSuccess?: (result: unknown) => void }
  ) => {
    opts?.onSuccess?.(calculatePreviewResult)
  }
)
let calculatePreviewResult: unknown = {
  resultLdr: 20,
  formulaCode: "F_MB_LDR_SCALE",
  calculationTrace: "10 * sqrt(150/48) / sqrt(300/72) = 20",
  factorAvailable: true,
  message: "ok",
}

vi.mock("@/hooks/finance/use-mb-dozing", () => ({
  useCalculateDozing: () => ({
    mutate: calculatePreviewMutate,
    isPending: false,
  }),
}))

// P7: FG (POY) required; stubbed as a number input (real picker: fg-poy-combobox.test.tsx).
vi.mock("@/components/finance/comboboxes/fg-poy-combobox", () => ({
  FgPoyCombobox: ({
    value,
    shadeCode,
    onChange,
  }: {
    value?: number
    shadeCode?: string
    onChange: (id: number) => void
  }) => (
    <input
      data-testid="fg-input"
      data-shade={shadeCode ?? ""}
      aria-label="FG picker"
      value={value ?? ""}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  ),
}))

vi.mock("@/components/finance/mb-recipe/fields/mb-cross-section-select", () => ({
  MBCrossSectionSelect: ({ value, onChange }: { value?: string; onChange: (v: string) => void }) => (
    <input data-testid="cs-input" aria-label="Cross Section" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
  ),
}))

import { MBSpinDuplicateDialog } from "@/components/finance/mb-spin/mb-spin-duplicate-dialog"
import type { MBSpin } from "@/types/finance/mb-spin"

const spin = {
  mbsId: "11111111-1111-1111-1111-111111111111",
  mbsMbhId: "22222222-2222-2222-2222-222222222222",
  mbsMgtName: "Sample Spin",
  mbsDenier: 150,
  mbsFilament: 48,
  mbsIsActive: true,
  mbsShadeCode: "SH-1",
  fgProductId: 42,
} as MBSpin

beforeEach(() => {
  duplicateMutateAsync.mockClear()
  calculatePreviewMutate.mockClear()
  calculatePreviewResult = {
    resultLdr: 20,
    formulaCode: "F_MB_LDR_SCALE",
    calculationTrace: "10 * sqrt(150/48) / sqrt(300/72) = 20",
    factorAvailable: true,
    message: "ok",
  }
})

describe("MBSpinDuplicateDialog — P4-T5 editable name/denier/filament override", () => {
  it("prefills Name with the parent name, read-only, no ' (copy)' suffix", () => {
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)

    const name = screen.getByLabelText(/^name/i)
    expect(name).toHaveValue("Sample Spin")
    expect(name).toHaveAttribute("readonly")
    expect(screen.queryByDisplayValue(/\(copy\)/)).not.toBeInTheDocument()
  })

  it("prefills Denier and Filament from the source spin's current values", () => {
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)

    expect(screen.getByLabelText(/denier/i)).toHaveValue(150)
    expect(screen.getByLabelText(/filament/i)).toHaveValue(48)
  })

  it("sends the edited values, not the source's, in the duplicate payload", async () => {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)

    await user.type(screen.getByLabelText(/^name/i), " edited") // read-only: ignored

    const denier = screen.getByLabelText(/denier/i)
    await user.clear(denier)
    await user.type(denier, "300")

    const filament = screen.getByLabelText(/filament/i)
    await user.clear(filament)
    await user.type(filament, "72")

    await user.clear(screen.getByTestId("fg-input"))
    await user.type(screen.getByTestId("fg-input"), "42")

    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))

    await waitFor(() => expect(duplicateMutateAsync).toHaveBeenCalledTimes(1))
    const payload = duplicateMutateAsync.mock.calls[0][0]
    expect(payload).toEqual({
      mbhId: spin.mbsMbhId,
      mbsId: spin.mbsId,
      mbsMgtName: "Sample Spin",
      mbsDenier: 300,
      mbsFilament: 72,
      fgProductId: 42,
    })
  })
})

describe("MBSpinDuplicateDialog — optional LDR", () => {
  async function submitWithLdr(ldr?: string) {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)
    await user.clear(screen.getByTestId("fg-input"))
    await user.type(screen.getByTestId("fg-input"), "42")
    if (ldr !== undefined) await user.type(screen.getByLabelText(/ldr \(optional\)/i), ldr)
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))
  }

  it("omits mbsRunLdrPct when the LDR field is empty", async () => {
    await submitWithLdr()
    await waitFor(() => expect(duplicateMutateAsync).toHaveBeenCalledTimes(1))
    expect(duplicateMutateAsync.mock.calls[0][0].mbsRunLdrPct).toBeUndefined()
  })

  it("sends the LDR as a number when set", async () => {
    await submitWithLdr("0.1234")
    await waitFor(() => expect(duplicateMutateAsync).toHaveBeenCalledTimes(1))
    expect(duplicateMutateAsync.mock.calls[0][0].mbsRunLdrPct).toBe(0.1234)
  })

  it("rejects zero and more than 4 decimals", async () => {
    await submitWithLdr("0")
    expect(await screen.findByText(/greater than zero/i, { selector: "p" })).toBeInTheDocument()
    expect(duplicateMutateAsync).not.toHaveBeenCalled()
  })

  it("rejects 5 decimals", async () => {
    await submitWithLdr("0.12345")
    await waitFor(() => expect(document.body.textContent).toMatch(/at most 4 decimals/i))
    expect(duplicateMutateAsync).not.toHaveBeenCalled()
  })
})

// P7-T6: the duplicate RPC also returns a recalc-impact PREVIEW (skipped
// children, affected products). The dialog must surface it when present and
// stay quiet (no extra UI) when it's absent/empty — this pins both halves.
describe("MBSpinDuplicateDialog — P7-T6 skip/impact summary", () => {
  it("shows a skip/impact summary when the response carries skipped + impact data", async () => {
    duplicateMutateAsync.mockResolvedValueOnce({
      spin: { ...spin, mbsMgtName: "Sample Spin (copy)" },
      impact: {
        skipped: [
          {
            mbsId: "33333333-3333-3333-3333-333333333333",
            mbsMgtName: "Locked Child",
            mbsStatus: "ACTUAL",
            reason: "STATUS_NOT_RND",
          },
        ],
        skippedCount: 1,
        impactPreview: [],
        impactTotalAffected: 2,
        impactTotalLocked: 1,
        impactTruncated: false,
      },
    })

    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)

    await user.clear(screen.getByTestId("fg-input"))
    await user.type(screen.getByTestId("fg-input"), "42")
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))

    expect(await screen.findByTestId("duplicate-impact-summary")).toBeInTheDocument()
    expect(screen.getByText("2 product(s) affected")).toBeInTheDocument()
    expect(screen.getByText("1 locked")).toBeInTheDocument()
    expect(screen.getByText("1 child spin(s) skipped")).toBeInTheDocument()
    expect(screen.getByText(/Locked Child/)).toBeInTheDocument()
    expect(screen.getByText(/STATUS_NOT_RND/)).toBeInTheDocument()

    // Form fields are replaced by the summary — the "Duplicate" submit button
    // is gone, only "Done" remains.
    expect(screen.queryByRole("button", { name: /^duplicate$/i })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^done$/i })).toBeInTheDocument()
  })

  it("renders no extra summary when the response has no skipped/impact data", async () => {
    duplicateMutateAsync.mockResolvedValueOnce({
      spin: { ...spin, mbsMgtName: "Sample Spin (copy)" },
      impact: {
        skipped: [],
        skippedCount: 0,
        impactPreview: [],
        impactTotalAffected: 0,
        impactTotalLocked: 0,
        impactTruncated: false,
      },
    })

    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={onOpenChange} mbSpin={spin} />)

    await user.clear(screen.getByTestId("fg-input"))
    await user.type(screen.getByTestId("fg-input"), "42")
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))

    await waitFor(() => expect(duplicateMutateAsync).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId("duplicate-impact-summary")).not.toBeInTheDocument()
    // The common case closes the dialog immediately instead of showing anything extra.
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("renders no extra summary when the response omits impact entirely", async () => {
    duplicateMutateAsync.mockResolvedValueOnce({ base: { isSuccess: true } })

    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={onOpenChange} mbSpin={spin} />)

    await user.clear(screen.getByTestId("fg-input"))
    await user.type(screen.getByTestId("fg-input"), "42")
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))

    await waitFor(() => expect(duplicateMutateAsync).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId("duplicate-impact-summary")).not.toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

// P7-T3: the duplicate form only lets the user edit Name/Denier/Filament (no
// cross-section field exists on this dialog — see mbs-cross-section handling
// in the parent MB Recipe, not on MBSpin), so the live preview only ever runs
// CalculateDozing in SCALE mode. It must (a) stay a thin, read-only wrapper —
// never compute LDR itself, (b) only fire once denier/filament diverge from
// the source spin, and (c) do nothing at all when the source spin carries no
// known LDR to scale from (nothing to preview against).
describe("MBSpinDuplicateDialog — P7-T3 live LDR preview", () => {
  const spinWithLdr = {
    ...spin,
    mbsLdrCalculatedPct: 10,
  } as MBSpin

  it("shows no preview when Denier/Filament are unchanged from the source", () => {
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spinWithLdr} />)

    expect(screen.queryByTestId("duplicate-ldr-preview")).not.toBeInTheDocument()
    expect(calculatePreviewMutate).not.toHaveBeenCalled()
  })

  it("calls CalculateDozing in SCALE mode and shows the resulting LDR once Denier changes", async () => {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spinWithLdr} />)

    const denier = screen.getByLabelText(/denier/i)
    await user.clear(denier)
    await user.type(denier, "300")

    await waitFor(() => expect(calculatePreviewMutate).toHaveBeenCalled(), { timeout: 2000 })
    const [payload] = calculatePreviewMutate.mock.calls[0]
    expect(payload).toEqual({
      mode: "SCALE",
      ldrRef: 10,
      denierRef: 150,
      filamentRef: 48,
      denierTarget: 300,
      filamentTarget: 48,
    })

    expect(await screen.findByTestId("duplicate-ldr-preview")).toBeInTheDocument()
    expect(screen.getByTestId("duplicate-ldr-preview-value")).toHaveTextContent("20%")
    // Labeled as a preview, not the value that will actually be saved.
    expect(screen.getByText(/preview only/i)).toBeInTheDocument()
  })

  it("shows the server's no-factor message and withholds any number when factorAvailable is false", async () => {
    calculatePreviewResult = {
      resultLdr: undefined,
      formulaCode: "F_MB_LDR_SCALE",
      calculationTrace: "",
      factorAvailable: false,
      message: "No conversion factor for this denier/filament pair.",
    }

    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spinWithLdr} />)

    const filament = screen.getByLabelText(/filament/i)
    await user.clear(filament)
    await user.type(filament, "72")

    await waitFor(() => expect(calculatePreviewMutate).toHaveBeenCalled(), { timeout: 2000 })

    expect(await screen.findByText("No conversion factor for this denier/filament pair.")).toBeInTheDocument()
    expect(screen.queryByTestId("duplicate-ldr-preview-value")).not.toBeInTheDocument()
  })

  it("never shows a preview when the source spin has no known LDR to scale from", async () => {
    const user = userEvent.setup()
    // `spin` (no mbsLdrCalculatedPct/mbsRunLdrPct/mbsLdrPrsn) — nothing to preview against.
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)

    const denier = screen.getByLabelText(/denier/i)
    await user.clear(denier)
    await user.type(denier, "300")

    // Give the debounce window a chance to fire, then confirm it never did.
    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(calculatePreviewMutate).not.toHaveBeenCalled()
    expect(screen.queryByTestId("duplicate-ldr-preview")).not.toBeInTheDocument()
  })

  it("does not preview from run LDR / LDR Rencana when calculated is empty (backend scales calc only)", async () => {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={{ ...spin, mbsRunLdrPct: 2, mbsLdrPrsn: 2 }} />)

    const denier = screen.getByLabelText(/denier/i)
    await user.clear(denier)
    await user.type(denier, "300")

    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(calculatePreviewMutate).not.toHaveBeenCalled()
    expect(screen.queryByTestId("duplicate-ldr-preview")).not.toBeInTheDocument()
  })
})

describe("MBSpinDuplicateDialog — P7 FG (POY) required, shade locked", () => {
  it("blocks submit without FG and locks the shade to the source spin", async () => {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={{ ...spin, fgProductId: 0 }} />)
    expect(screen.getByTestId("fg-input")).toHaveAttribute("data-shade", "SH-1")
    expect(screen.getByText(/locked from source/i)).toHaveTextContent("SH-1")
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))
    expect(await screen.findByText(/FG Product \(POY\) is required/i)).toBeInTheDocument()
    expect(duplicateMutateAsync).not.toHaveBeenCalled()
  })
})

describe("MBSpinDuplicateDialog — FG is not pre-filled from the source (P7-R1)", () => {
  it("starts with an empty FG even when the source has one, and blocks submit", async () => {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={spin} />)
    expect(screen.getByTestId("fg-input")).toHaveValue("")
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))
    expect(await screen.findByText(/FG Product \(POY\) is required/i)).toBeInTheDocument()
    expect(duplicateMutateAsync).not.toHaveBeenCalled()
  })
})

describe("MBSpinDuplicateDialog — cross section", () => {
  const csSpin = { ...spin, mbsCrossSection: "RND", mbsLdrCalculatedPct: 10 } as MBSpin

  async function submit(user: ReturnType<typeof userEvent.setup>) {
    await user.clear(screen.getByTestId("fg-input"))
    await user.type(screen.getByTestId("fg-input"), "42")
    await user.click(screen.getByRole("button", { name: /^duplicate$/i }))
    await waitFor(() => expect(duplicateMutateAsync).toHaveBeenCalledTimes(1))
    return duplicateMutateAsync.mock.calls[0][0]
  }

  it("defaults to the source cross section and omits it when unchanged", async () => {
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={csSpin} />)
    expect(screen.getByTestId("cs-input")).toHaveValue("RND")
    expect((await submit(user)).mbsCrossSection).toBeUndefined()
  })

  it("sends mbsCrossSection when changed and shows the cross-section LDR as the main number", async () => {
    calculatePreviewMutate.mockImplementation((payload: unknown, opts?: { onSuccess?: (r: unknown) => void }) => {
      const p = payload as { mode: string }
      opts?.onSuccess?.(p.mode === "XSECTION" ? { ...(calculatePreviewResult as object), resultLdr: 12 } : calculatePreviewResult)
    })
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={csSpin} />)
    const cs = screen.getByTestId("cs-input")
    await user.clear(cs)
    await user.type(cs, "TBL")

    const ref = await screen.findByTestId("duplicate-ldr-xsection-ref", undefined, { timeout: 2000 })
    expect(ref).toHaveTextContent("12%")
    expect(ref).toHaveClass("font-semibold")
    expect(screen.getByText(/cross section TBL/i)).toBeInTheDocument()
    // the non-converted value moves to the small secondary line
    expect(screen.getByTestId("duplicate-ldr-preview-value")).toHaveClass("text-xs")
    expect(screen.queryByTestId("duplicate-ldr-final")).not.toBeInTheDocument()
    expect(calculatePreviewMutate.mock.calls.some(([p]) => (p as { mode: string }).mode === "XSECTION")).toBe(true)
    expect((await submit(user)).mbsCrossSection).toBe("TBL")
  })

  it("'Use as LDR' saves the cross-section value as the clone LDR", async () => {
    calculatePreviewMutate.mockImplementation((payload: unknown, opts?: { onSuccess?: (r: unknown) => void }) => {
      const p = payload as { mode: string }
      opts?.onSuccess?.(p.mode === "XSECTION" ? { ...(calculatePreviewResult as object), resultLdr: 1.76184089330828 } : calculatePreviewResult)
    })
    const user = userEvent.setup()
    render(<MBSpinDuplicateDialog open onOpenChange={() => {}} mbSpin={csSpin} />)
    const cs = screen.getByTestId("cs-input")
    await user.clear(cs)
    await user.type(cs, "TBL")
    await screen.findByTestId("duplicate-ldr-xsection-ref", undefined, { timeout: 2000 })
    await user.click(screen.getByRole("button", { name: /use as ldr/i }))
    expect(screen.getByLabelText(/ldr \(optional\)/i)).toHaveValue(1.7618)
    expect((await submit(user)).mbsRunLdrPct).toBe(1.7618)
  })
})
