/**
 * MBRecipeFormDialog — P6 rebuild.
 *
 * These tests pin the rules that are easy to "helpfully" break later:
 *
 *  1. K-4 (carried over from the pre-P6 suite): `mbhDozing` must never be sent as
 *     a fabricated 0. The column is retired (D30) and is not rendered, so any 0 in
 *     a payload was never typed by a user.
 *  2. VS Number is required FREE TEXT — literal "NA" and literal "0" must pass.
 *     177 production heads hold '0'. Any regex smuggled back in fails here.
 *  3. Number of Process is REQUIRED with no default.
 *  4. Check Status / Lusture / FG (POY) are gone from the modal and payloads.
 *  5. One modal, no tabs; status defaults to "R and D".
 *  6. ~~Additional shades are capped at 2.~~
 *     R14 (2026-08-26): the additional-shade editor was REMOVED from the modal at
 *     the user's request. What is pinned now is the data-safety rule that replaced
 *     it: the update payload still sends `replaceAdditionalShades: true`, so the
 *     shades of an existing recipe MUST still round-trip out of the form verbatim.
 *     If they ever came back as [], saving any legacy recipe would delete them.
 *
 * The Radix-based selects/combobox are stubbed with plain inputs: their popovers
 * need real pointer events that jsdom does not provide. Their own invariants (no
 * default option, master-sourced list) are covered in mb-recipe-fields.test.tsx.
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

// ─── Module mocks ─────────────────────────────────────────────────────────────

const toastError = vi.fn()
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }))

const createMutateAsync = vi.fn().mockResolvedValue({ base: { isSuccess: true } })
const updateMutateAsync = vi.fn().mockResolvedValue({ base: { isSuccess: true } })

vi.mock("@/hooks/finance/use-mb-head", () => ({
  useCreateMBHead: () => ({ mutateAsync: createMutateAsync, isPending: false }),
  useUpdateMBHead: () => ({ mutateAsync: updateMutateAsync, isPending: false }),
}))

// Stub only the Radix-driven pickers.
vi.mock("@/components/finance/mb-recipe/fields", async () => {
  const actual = await vi.importActual<typeof import("@/components/finance/mb-recipe/fields")>(
    "@/components/finance/mb-recipe/fields",
  )
  const stub = (testid: string, label: string) =>
    function Stub({
      value,
      onChange,
    }: {
      value: string | undefined
      onChange: (v: string) => void
      disabled?: boolean
    }) {
      return (
        <input
          data-testid={testid}
          aria-label={label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    }
  return {
    ...actual,
    MBStatusSelect: stub("status-select", "Status"),
    MBNoOfProcessSelect: stub("no-of-process-select", "Number of Process"),
    MBCrossSectionSelect: stub("cross-section-select", "Cross Section"),
  }
})

vi.mock("@/components/finance/comboboxes/mb-final-product-combobox", () => ({
  MBFinalProductCombobox: ({
    value,
    onChange,
  }: {
    value: string | undefined
    onChange: (v: string) => void
  }) => (
    <input
      data-testid="final-product-combobox"
      aria-label="Final Product"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}))

// R10 (2026-08-26): ShadeCombobox replaced the free-text Shade Code / Shade
// Name inputs with a master-backed picker (its own popover/search behaviour
// is covered in shade-combobox.test.tsx). Stubbed here the same way as the
// other Radix-driven pickers above — two plain inputs so fillRequiredForCreate
// can still set code and name independently by label.
vi.mock("@/components/finance/shade/shade-combobox", () => ({
  ShadeCombobox: ({
    code,
    name,
    onSelect,
  }: {
    code: string | undefined
    name: string | undefined
    onSelect: (shadeCode: string, shadeName: string) => void
    disabled?: boolean
  }) => (
    <>
      <input
        data-testid="shade-code-input"
        aria-label="Shade Code"
        value={code ?? ""}
        onChange={(e) => onSelect(e.target.value, name ?? "")}
      />
      <input
        data-testid="shade-name-input"
        aria-label="Shade Name"
        value={name ?? ""}
        onChange={(e) => onSelect(code ?? "", e.target.value)}
      />
    </>
  ),
}))

// ─── Import under test (after the mocks are registered) ───────────────────────

import { MBRecipeFormDialog } from "@/components/finance/mb-recipe/mb-recipe-form-dialog"
import type { MBHead } from "@/types/finance/mb-head"

// ─── Fixtures ────────────────────────────────────────────────────────────────

const BASE_ROW = {
  mbhId: "mbh-1",
  mbhOracleSysId: "ORA-1", mbhOrionItemCode: "",
  mbhMbCosting: "MBH-2024-001",
  mbhMgtName: "Mgt One",
  mbhDenier: 150.5,
  mbhFilament: 48,
  mbhDozing: undefined,
  mbhIsActive: true,
  mbhCheckStatus: "Current",
  mbhCheckStatusCalc: "Approved",
  mbhStatus: "Spinning",
  mbhLdrPrsn: 1.25,
  mbhRunLdrPct: 3.55,
  mbhFinalProduct: "FP-1",
  mbhCode: "C-1",
  entryStatus: "DRAFT",
  isBoughtout: false,
  audit: undefined,
  currentVersion: 1,
  machineFixedTotal: "0",
  stateReason: "",
  devCode: "DEV-1",
  shadeCode: "",
  shadeName: "Shade One",
  crossSection: "RND",
  lustureCode: "SD",
  costProductId: 0,
  costGeneratedAt: "",
  costGeneratedBy: "",
  paramWaste: "",
  paramQualityLoss: "",
  paramEfficiency: "",
  paramDevExpense: "",
  paramPacking: "",
  paramMbProdPerDay: "",
  paramThroughputPerHour: "",
  paramNoOfProcess: "",
  machineId: "mc-1",
  mbhVsNumber: "71125",
  mbhNoOfProcess: "T",
  additionalShades: [],
  mbhIsLocked: undefined,
  mbhUnlockRequestedAt: undefined,
  mbhUnlockRequestedBy: undefined,
  fgProductId: 5, // P7: FG is required on edit, so the base row carries one
  fgItemCode: "",
  fgProductCode: "",
  fgProductName: "",
  supersededByHeadId: "",
  supersededAt: "",
} satisfies MBHead

/** A row whose `mbh_dozing` is NULL in the DB — the case the old chain corrupted. */
const ROW_WITH_NULL_DOZING: MBHead = { ...BASE_ROW }

/**
 * R14 — a stored recipe that already has additional shades. The editor for these
 * is gone from the UI, so this row is the only way the values can reach the form:
 * they must survive an untouched save.
 */
const ROW_WITH_SHADES: MBHead = {
  ...BASE_ROW,
  additionalShades: [
    { mbhsSeqNo: 1, mbhsShadeCode: "AS-1", mbhsShadeName: "Additional One" },
    { mbhsSeqNo: 2, mbhsShadeCode: "AS-2", mbhsShadeName: "" },
  ],
} as MBHead

/** A row that legitimately carries a dozing value — must survive untouched. */
const ROW_WITH_DOZING: MBHead = { ...BASE_ROW, mbhDozing: 3.55 }

function renderDialog(mbHead: MBHead | null = null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MBRecipeFormDialog open onOpenChange={() => {}} mbHead={mbHead} />
    </QueryClientProvider>,
  )
}

function input(label: RegExp) {
  return screen.getByLabelText(label) as HTMLInputElement
}

async function submit() {
  await userEvent.click(screen.getByRole("button", { name: /^(create|update)$/i }))
}

function setField(label: RegExp, value: string) {
  fireEvent.change(input(label), { target: { value } })
}

/**
 * Fills every required field so a create submit succeeds. `vsNumber` is a
 * parameter because the free-text rule is exactly what several tests vary.
 */
function fillRequiredForCreate(vsNumber = "71125") {
  setField(/mb costing code/i, "MBH-NEW-1")
  setField(/dev no/i, "DEV-9")
  setField(/vs number/i, vsNumber)
  setField(/^shade code/i, "SC-9")
  setField(/shade name/i, "Shade Nine")
  setField(/^denier/i, "150")
  setField(/filaments/i, "48")
  setField(/cross section/i, "RND")
  setField(/^ldr %/i, "3.55")
  setField(/final product/i, "FP-9")
  setField(/number of process/i, "T")
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
})

// ============================================================================
// K-4 — the empty dozing field must not become 0
// ============================================================================

describe("MBRecipeFormDialog — K-4 mbhDozing must not be fabricated as 0", () => {
  it("(a) omits mbhDozing entirely on create when dozing was never filled in", async () => {
    renderDialog()
    fillRequiredForCreate()
    await submit()

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    const payload = createMutateAsync.mock.calls[0][0]
    // The regression this guards: the old zod chain sent 0 here.
    expect(payload.mbhDozing).not.toBe(0)
    expect(payload.mbhDozing).toBeUndefined()
  })

  it("(b) leaves a NULL dozing NULL on update when the row is saved untouched", async () => {
    renderDialog(ROW_WITH_NULL_DOZING)
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    const data = updateMutateAsync.mock.calls[0][0].data
    expect(data.mbhDozing).not.toBe(0)
    expect(data.mbhDozing).toBeUndefined()
  })

  it("(c) round-trips an existing dozing value unchanged (fix does not clobber real data)", async () => {
    renderDialog(ROW_WITH_DOZING)
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    expect(updateMutateAsync.mock.calls[0][0].data.mbhDozing).toBe(3.55)
  })

  it("still never renders a Dozing input (D30 stays in force; G5 label undecided)", () => {
    renderDialog(ROW_WITH_DOZING)
    expect(document.querySelector('[name="mbhDozing"]')).toBeNull()
    expect(screen.queryByLabelText(/dozing/i)).not.toBeInTheDocument()
  })
})

// ============================================================================
// VS Number — required, but FREE TEXT (OQ-17 closed: no format rule)
// ============================================================================

describe("MBRecipeFormDialog — VS Number is required free text", () => {
  it("accepts the literal \"NA\" — no format rule may reject it", async () => {
    renderDialog()
    fillRequiredForCreate("NA")
    await submit()

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    expect(createMutateAsync.mock.calls[0][0].mbhVsNumber).toBe("NA")
  })

  it("accepts the literal \"0\" — 177 production heads hold exactly this", async () => {
    renderDialog()
    fillRequiredForCreate("0")
    await submit()

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    expect(createMutateAsync.mock.calls[0][0].mbhVsNumber).toBe("0")
  })

  it("does not normalise or uppercase the entered value", async () => {
    renderDialog()
    fillRequiredForCreate("  vs-78545  ")
    await submit()

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    expect(createMutateAsync.mock.calls[0][0].mbhVsNumber).toBe("  vs-78545  ")
  })

  it("still rejects a genuinely empty VS Number (required)", async () => {
    renderDialog()
    fillRequiredForCreate("")
    await submit()

    expect(await screen.findByText(/vs number is required/i)).toBeInTheDocument()
    expect(createMutateAsync).not.toHaveBeenCalled()
  })
})

// ============================================================================
// Number of Process — gate U-B: no default may be invented
// ============================================================================

describe("MBRecipeFormDialog — Number of Process is required, no default", () => {
  it("renders empty on a new recipe", () => {
    renderDialog()
    expect(input(/number of process/i).value).toBe("")
  })

  it("blocks submit when empty and shows the message", async () => {
    renderDialog()
    fillRequiredForCreate()
    setField(/number of process/i, "")
    await submit()
    expect(await screen.findByText(/number of process is required/i)).toBeInTheDocument()
    expect(createMutateAsync).not.toHaveBeenCalled()
  })

  it("sends the value verbatim once the user picks one", async () => {
    renderDialog()
    fillRequiredForCreate()
    await submit()
    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    expect(createMutateAsync.mock.calls[0][0].mbhNoOfProcess).toBe("T")
  })
})

describe("MBRecipeFormDialog — status default and removed fields", () => {
  it("defaults Status to the literal 'R and D' on create", () => {
    renderDialog()
    expect((screen.getByTestId("status-select") as HTMLInputElement).value).toBe("R and D")
  })

  it("payload has no fgProductId / mbhLustureCode / mbhCheckStatus (create + update)", async () => {
    renderDialog()
    fillRequiredForCreate()
    await submit()
    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    const c = createMutateAsync.mock.calls[0][0]
    expect(c.mbhStatus).toBe("R and D")
    for (const k of ["fgProductId", "mbhLustureCode", "mbhCheckStatus"]) expect(c).not.toHaveProperty(k)
  })

  it("update omits fgProductId / mbhLustureCode / mbhCheckStatus", async () => {
    renderDialog({ ...BASE_ROW, mbhNoOfProcess: "T", fgProductId: 5 } as MBHead)
    await submit()
    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    const d = updateMutateAsync.mock.calls[0][0].data
    for (const k of ["fgProductId", "mbhLustureCode", "mbhCheckStatus"]) expect(d).not.toHaveProperty(k)
  })

  it("renders no lusture, check status or FG (POY) control, and no tabs", () => {
    renderDialog(ROW_WITH_NULL_DOZING)
    expect(screen.queryByLabelText(/lusture/i)).toBeNull()
    expect(screen.queryByTestId("mb-check-status-display")).toBeNull()
    expect(screen.queryByText(/FG Product \(POY\)/i)).toBeNull()
    expect(screen.queryByRole("tab")).toBeNull()
    expect(screen.getByText("FG (Final Product)")).toBeInTheDocument()
  })
})

// ============================================================================
// Additional shades — max 2, code required, name optional
// ============================================================================

describe("MBRecipeFormDialog — additional shades (R14: UI removed, data preserved)", () => {
  it("renders no additional-shade editor anywhere in the modal", async () => {
    renderDialog(ROW_WITH_SHADES)

    // The Add button and every numbered row input are gone.
    expect(screen.queryByTestId("add-additional-shade")).toBeNull()
    expect(screen.queryByLabelText(/additional shade 1 code/i)).toBeNull()
    expect(screen.queryByLabelText(/additional shade 1 name/i)).toBeNull()
    expect(screen.queryByLabelText(/additional shade 2 code/i)).toBeNull()
    // ...and so is the section heading. Narrow on purpose: /shade/i alone would
    // also match the still-present "Shade Code" / "Shade Name" fields.
    expect(screen.queryByText(/additional shades/i)).toBeNull()
  })

  it("🔴 still submits the stored shades VERBATIM on an untouched update", async () => {
    // This is the data-loss guard. replaceAdditionalShades is true, so whatever
    // this array holds becomes the stored state. An empty array here would wipe
    // AS-1/AS-2 from the database the moment a user pressed Update.
    renderDialog(ROW_WITH_SHADES)
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    const data = updateMutateAsync.mock.calls[0][0].data
    expect(data.replaceAdditionalShades).toBe(true)
    expect(data.additionalShades).toEqual([
      { mbhsSeqNo: 1, mbhsShadeCode: "AS-1", mbhsShadeName: "Additional One" },
      // A blank stored name stays absent rather than becoming "" (D13).
      { mbhsSeqNo: 2, mbhsShadeCode: "AS-2", mbhsShadeName: undefined },
    ])
  })

  it("does not invent shades for a recipe that has none", async () => {
    renderDialog(ROW_WITH_NULL_DOZING)
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    expect(updateMutateAsync.mock.calls[0][0].data.additionalShades).toEqual([])
  })

  it("sets replaceAdditionalShades so the submitted array is authoritative", async () => {
    renderDialog(ROW_WITH_NULL_DOZING)
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    // Without this flag the backend leaves stored shades alone. It is kept AFTER
    // R14 precisely because the form no longer edits shades — see the round-trip
    // test above for why that is only safe while the values are echoed back.
    expect(updateMutateAsync.mock.calls[0][0].data.replaceAdditionalShades).toBe(true)
  })

  it("carries no additional shades on a fresh create", async () => {
    renderDialog()
    fillRequiredForCreate()
    await submit()

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    expect(createMutateAsync.mock.calls[0][0].additionalShades).toEqual([])
  })
})

// ============================================================================
// Required fields + cross-tab error visibility
// ============================================================================

describe("MBRecipeFormDialog — required fields", () => {
  it("refuses to submit an empty create and shows errors", async () => {
    renderDialog()
    await submit()

    expect(await screen.findByText(/mb costing code is required/i)).toBeInTheDocument()
    expect(screen.getByText(/dev no is required/i)).toBeInTheDocument()
    expect(screen.getByText(/FG \(Final Product\) is required/i)).toBeInTheDocument()
    expect(createMutateAsync).not.toHaveBeenCalled()
  })

  it("keeps the LDR fields intact on update", async () => {
    renderDialog({ ...ROW_WITH_NULL_DOZING, mbhNoOfProcess: "T" } as MBHead)
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    expect(updateMutateAsync.mock.calls[0][0].data).toMatchObject({
      mbhId: "mbh-1",
      mbhLdrPrsn: 1.25,
      mbhRunLdrPct: 3.55,
      mbhIsActive: true,
    })
  })
})

// ============================================================================
// MB name = costing — the single input drives both fields
// ============================================================================

describe("MBRecipeFormDialog — MB name equals costing", () => {
  it("create sends mbhMgtName equal to mbhMbCosting", async () => {
    renderDialog()
    fillRequiredForCreate()
    await submit()

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1))
    const payload = createMutateAsync.mock.calls[0][0]
    expect(payload.mbhMbCosting).toBe("MBH-NEW-1")
    expect(payload.mbhMgtName).toBe(payload.mbhMbCosting)
  })

  it("update sends mbhMgtName equal to mbhMbCosting, even when the costing code is renamed", async () => {
    renderDialog(BASE_ROW)
    setField(/mb costing code/i, "MBH-RENAMED-7")
    await submit()

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1))
    const data = updateMutateAsync.mock.calls[0][0].data
    expect(data.mbhMbCosting).toBe("MBH-RENAMED-7")
    expect(data.mbhMgtName).toBe(data.mbhMbCosting)
  })
})

describe("MBRecipeFormDialog invalid submit", () => {
  it("shows the hidden Shade Name error and names it in a toast", async () => {
    renderDialog({ ...BASE_ROW, shadeName: "" })
    await submit()
    expect(await screen.findByText(/Shade Name is required\. Pick a shade/)).toBeTruthy()
    expect(toastError.mock.calls[0][1].description).toContain("Shade Name: Shade Name is required")
    expect(updateMutateAsync).not.toHaveBeenCalled()
  })
})
