// KYP revision editor (K007). Load-bearing: HELIOS-2 (backend fixture kypfixture.Helios2) can be entered
// completely through the UI and produces the SaveRevision payload the backend expects; material names are
// generated live (KD-04); RELEASED revisions are read-only.
import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const TVP3 = "00000000-0000-4000-8000-00000000c003"

vi.mock("@/hooks/finance/use-machine", () => ({
  useMachines: () => ({ data: { data: [{ machineId: TVP3, machineCode: "TVP-3", machineName: "Superba line 3" }] }, isLoading: false }),
}))
vi.mock("@/hooks/finance/use-customer", () => ({
  useCustomers: () => ({ data: { data: [{ customerId: 1, customerCode: "C001", customerName: "BROTHER" }] }, isLoading: false }),
}))

import { KypRevisionEditor } from "@/components/finance/kyp/document/kyp-revision-editor"
import { KypInputPosition, KypRevisionStatus, KypSourceType, KypTwistDirection, type KypRevision, type SaveRevisionRequest } from "@/types/finance/kyp"
import type { KypClassification, KypMaterialType, KypProcessType } from "@/types/generated/finance/v1/kyp_master"

const classifications = [{ classificationId: 1, code: "DOPEDYED", name: "Dopedyed", sortOrder: 10, isActive: true }] as KypClassification[]
const materialTypes = [
  { materialTypeId: 1, code: "BASE_POY", name: "BASE POY", sortOrder: 10, isActive: true,
    relevantFields: ["SUITABLE_LINE", "DENIER", "FILAMENT", "LUSTER", "CROSS_SECTION", "TRIAL_CODE", "ITEM_CODE"] },
  { materialTypeId: 3, code: "ATY", name: "ATY", sortOrder: 30, isActive: true,
    relevantFields: ["DENIER", "FILAMENT", "LUSTER", "SHADE_NAME", "CROSS_SECTION", "TRIAL_CODE", "ITEM_CODE"] },
] as KypMaterialType[]
const processTypes = [
  { processTypeId: 3, code: "CABLING", name: "Cabling", sortOrder: 30, isActive: true, params: [] },
  { processTypeId: 5, code: "SUPERBA_HEATSET", name: "Superba Heatset", sortOrder: 50, isActive: true,
    params: [{ label: "TEMPERATURE", unit: "°C", sortOrder: 0 }] },
] as unknown as KypProcessType[]

function revision(p: Partial<KypRevision> = {}): KypRevision {
  return {
    revisionId: 10, kypId: 7, kypName: "HELIOS-2", revNo: 0, status: KypRevisionStatus.KYP_REVISION_STATUS_DRAFT,
    header: undefined, materials: [], steps: [], packing: undefined, notes: "", releasedAt: "", releasedBy: "", audit: undefined,
    ...p,
  }
}

function renderEditor(rev: KypRevision, onSave = vi.fn().mockResolvedValue(undefined), readOnly = false) {
  render(<KypRevisionEditor revision={rev} readOnly={readOnly} classifications={classifications} materialTypes={materialTypes}
    processTypes={processTypes} onSave={onSave} />)
  return onSave
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

// Transcript of kypfixture.Helios2: [type, denier, filament, luster, shade, trial, item]
const HELIOS_MATERIALS: [string, number, number, string, string, string, string][] = [
  ["BASE_POY", 500, 72, "DSD- ALIMA GY 7347-03", "", "", "A1F2AC9"],
  ["BASE_POY", 500, 72, "DSD-GUNMETAL GY 7467-01", "", "", "A1F2R22"],
  ["BASE_POY", 500, 72, "DSD-JET BLACK Z114S", "", "", "78K4U01"],
  ["ATY", 1800, 432, "", "ALIMA GY + GUNMETAL GY", "SR 326", ""],
  ["ATY", 1800, 432, "", "GUNMETAL GY + JET BLACK", "SR 327", ""],
  ["ATY", 1800, 432, "", "JET BLACK + ALIMA GY", "SR 328", ""],
]

describe("KypRevisionEditor", () => {
  it("enters HELIOS-2 completely and sends the expected SaveRevision payload", async () => {
    const user = userEvent.setup()
    const onSave = renderEditor(revision())

    // Header
    type("Classification", "DOPEDYED")
    type("Development date", "2026-11-02")
    type("Product description", "TTM 5400 HELIOS-2")
    type("Product description display", "HELIOS-2 5400")
    type("SR.No", "SR-77")

    // Raw material group 1 with 6 rows
    fireEvent.click(screen.getByRole("button", { name: /add raw material group/i }))
    for (let i = 1; i < HELIOS_MATERIALS.length; i++) fireEvent.click(screen.getByRole("button", { name: /add material to group 1/i }))
    HELIOS_MATERIALS.forEach(([t, den, fil, lus, shade, trial, item], i) => {
      const n = i + 1
      type(`Material ${n} type`, t)
      type(`Material ${n} Denier`, String(den))
      type(`Material ${n} Filament`, String(fil))
      if (lus) type(`Material ${n} Luster / type of tex`, lus)
      if (shade) type(`Material ${n} Shade name`, shade)
      type(`Material ${n} Cross sec.`, "RND")
      if (trial) type(`Material ${n} Trial code`, trial)
      if (item) type(`Material ${n} Item code`, item)
    })
    // Name is generated live from the attributes (KD-04); fields not relevant for the type are disabled.
    expect(screen.getByTestId("material-name-M1")).toHaveTextContent("BASE POY 500/72 DSD- ALIMA GY 7347-03")
    expect(screen.getByTestId("material-name-M4")).toHaveTextContent("ATY 1800/432 ALIMA GY + GUNMETAL GY")
    expect(screen.getByLabelText("Material 1 Shade name")).toBeDisabled()
    expect(screen.getByLabelText("Material 4 Suitable line")).toBeDisabled()

    // Processes A, B, C
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: /add process/i }))
    expect((screen.getByLabelText("Process 3 label") as HTMLInputElement).value).toBe("C")

    type("Process 1 type", "CABLING")
    type("Process 1 output", 'TCY 3600/864-210 TPM "S"')
    type("Process 1 TPM", "210")
    type("Process 1 twist", String(KypTwistDirection.KYP_TWIST_DIRECTION_S))
    fireEvent.click(screen.getByRole("button", { name: "Add input to process 1" }))
    fireEvent.click(screen.getByRole("button", { name: "Add input to process 1" }))
    type("Process 1 input 1 source", "M:M4")
    type("Process 1 input 1 position", String(KypInputPosition.KYP_INPUT_POSITION_TOP))
    type("Process 1 input 2 source", "M:M5")
    type("Process 1 input 2 position", String(KypInputPosition.KYP_INPUT_POSITION_BOTTOM))

    type("Process 2 type", "CABLING")
    type("Process 2 output", 'TCY 5400/1296-210 TPM "S"')
    type("Process 2 TPM", "210")
    type("Process 2 twist", String(KypTwistDirection.KYP_TWIST_DIRECTION_S))
    fireEvent.click(screen.getByRole("button", { name: "Add input to process 2" }))
    fireEvent.click(screen.getByRole("button", { name: "Add input to process 2" }))
    type("Process 2 input 1 source", "M:M6")
    type("Process 2 input 1 position", String(KypInputPosition.KYP_INPUT_POSITION_TOP))
    type("Process 2 input 2 source", "S:u1") // process A (inputs refer to the local step id)
    type("Process 2 input 2 position", String(KypInputPosition.KYP_INPUT_POSITION_BOTTOM))
    // The input picker lists materials by their generated name, never by the internal ref key.
    const src = screen.getByLabelText("Process 2 input 1 source")
    expect(within(src).getByRole("option", { name: "RM-1: ATY 1800/432 JET BLACK + ALIMA GY" })).toBeInTheDocument()

    // C: heatset; the process type template fills a parameter row, which HELIOS-2 does not use.
    type("Process 3 type", "SUPERBA_HEATSET")
    expect((screen.getByLabelText("Process 3 parameter 1 label") as HTMLInputElement).value).toBe("TEMPERATURE")
    expect((screen.getByLabelText("Process 3 parameter 1 unit") as HTMLInputElement).value).toBe("°C")
    fireEvent.click(screen.getByRole("button", { name: "Remove parameter 1 of process C" }))
    fireEvent.click(screen.getByRole("button", { name: "Add input to process 3" }))
    type("Process 3 input 1 source", "S:u2")
    await user.click(screen.getByRole("button", { name: "Add machine to process 3" }))
    await user.click(await screen.findByText("Superba line 3"))
    await user.keyboard("{Escape}")
    expect(screen.getByRole("button", { name: "Remove machine TVP-3" })).toBeInTheDocument()

    type("Packing weight (kg)", "2")
    type("Notes", "TRIAL WE USED POY 250/36 WITH DOUBLE CREAL PROCESS")

    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(onSave).toHaveBeenCalledTimes(1)
    const p = onSave.mock.calls[0][0] as SaveRevisionRequest

    expect(p.kypId).toBe(7)
    expect(p.revNo).toBe(0)
    expect(p.header).toEqual({
      classificationCode: "DOPEDYED", developmentDate: "2026-11-02", productDescription: "TTM 5400 HELIOS-2",
      productDescDisplay: "HELIOS-2 5400", srNo: "SR-77", customerCode: "", customerName: "",
    })
    expect(p.materials).toEqual(HELIOS_MATERIALS.map(([t, den, fil, lus, shade, trial, item], i) => ({
      refKey: `M${i + 1}`, groupNo: 1, materialTypeCode: t, suitableLine: "", denier: den, filament: fil, luster: lus,
      shadeName: shade, crossSection: "RND", trialCode: trial, itemCode: item, sortOrder: i, sources: [], positionX: 0, positionY: 0,
    })))
    const M = KypSourceType.KYP_SOURCE_TYPE_MATERIAL
    const S = KypSourceType.KYP_SOURCE_TYPE_STEP
    const TOP = KypInputPosition.KYP_INPUT_POSITION_TOP
    const BOTTOM = KypInputPosition.KYP_INPUT_POSITION_BOTTOM
    const NONE = KypInputPosition.KYP_INPUT_POSITION_UNSPECIFIED
    const twistS = KypTwistDirection.KYP_TWIST_DIRECTION_S
    const step = (label: string, code: string, sortOrder: number, outputText: string, tpm: string, twist: KypTwistDirection,
      inputs: [KypSourceType, string, KypInputPosition][], machines: string[] = []) => ({
      label, processTypeCode: code, sortOrder, outputText, tpm, twistDirection: twist, notes: "",
      inputs: inputs.map(([sourceType, sourceRef, position], j) => ({ sourceType, sourceRef, position, ends: 1, sortOrder: j })),
      machines: machines.map((machineId) => ({ machineId })), params: [], positionX: 0, positionY: 0,
    })
    expect(p.steps).toEqual([
      step("A", "CABLING", 1, 'TCY 3600/864-210 TPM "S"', "210", twistS, [[M, "M4", TOP], [M, "M5", BOTTOM]]),
      step("B", "CABLING", 2, 'TCY 5400/1296-210 TPM "S"', "210", twistS, [[M, "M6", TOP], [S, "A", BOTTOM]]),
      step("C", "SUPERBA_HEATSET", 3, "", "", KypTwistDirection.KYP_TWIST_DIRECTION_UNSPECIFIED, [[S, "B", NONE]], [TVP3]),
    ])
    expect(p.packing).toEqual({ finalDescription: "", packingWeightKg: "2", positionX: 0, positionY: 0 })
    expect(p.notes).toBe("TRIAL WE USED POY 250/36 WITH DOUBLE CREAL PROCESS")
  }, 30_000)

  it("takes the customer from the master or clears it", async () => {
    const user = userEvent.setup()
    const onSave = renderEditor(revision({ header: { classificationCode: "", classificationName: "", developmentDate: "", productDescription: "",
      productDescDisplay: "", srNo: "", customerCode: "", customerName: "" } }))
    await user.click(screen.getByText("No customer"))
    await user.click(await screen.findByText("BROTHER"))
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(onSave.mock.calls[0][0].header).toMatchObject({ customerCode: "C001", customerName: "BROTHER" })
    fireEvent.click(screen.getByRole("button", { name: "Clear customer" }))
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(onSave.mock.calls[1][0].header).toMatchObject({ customerCode: "", customerName: "" })
  })

  it("keeps step references through relabeling and blocks save on client-side errors", () => {
    const onSave = renderEditor(revision())
    fireEvent.click(screen.getByRole("button", { name: /add process/i }))
    fireEvent.click(screen.getByRole("button", { name: /add process/i }))
    type("Process 1 type", "CABLING")
    type("Process 2 type", "CABLING")
    fireEvent.click(screen.getByRole("button", { name: "Add input to process 2" }))
    type("Process 2 input 1 source", "S:u1")
    // Clearing the label, colliding with B, then retyping must not lose the reference.
    type("Process 1 label", "")
    type("Process 1 label", "B")
    type("Process 1 label", "a1")
    const sel = screen.getByLabelText("Process 2 input 1 source") as HTMLSelectElement
    expect(sel.value).toBe("S:u1")
    expect(sel.selectedOptions[0].textContent).toBe("Process A1")
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(onSave.mock.calls[0][0].steps[1].inputs[0]).toMatchObject({ sourceType: KypSourceType.KYP_SOURCE_TYPE_STEP, sourceRef: "A1" })
    type("Process 2 input 1 ends", "0")
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(screen.getByRole("alert")).toHaveTextContent(/ends must be 1..999/)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it("maps step labels from the server to local ids and back", () => {
    const S = KypSourceType.KYP_SOURCE_TYPE_STEP
    const stepOf = (label: string, sortOrder: number, from?: string) => ({
      stepId: sortOrder, label, processTypeCode: "PLY", processTypeName: "Ply", sortOrder, outputText: "", tpm: "", twistDirection: 0, notes: "",
      inputs: from ? [{ sourceType: S, sourceRef: from, position: 0, ends: 2, sortOrder: 0 }] : [], machines: [], params: [], positionX: 0, positionY: 0,
    })
    const onSave = renderEditor(revision({ steps: [stepOf("B", 2, "A"), stepOf("A", 1)] }))
    expect((screen.getByLabelText("Process 2 input 1 source") as HTMLSelectElement).value).toBe("S:u1")
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(onSave.mock.calls[0][0].steps.map((s: { label: string; inputs: { sourceRef: string; ends: number }[] }) => [s.label, s.inputs.map((i) => i.sourceRef)]))
      .toEqual([["A", []], ["B", ["A"]]])
  })

  it("shows a RELEASED revision read-only with the generated material names", () => {
    renderEditor(revision({
      status: KypRevisionStatus.KYP_REVISION_STATUS_RELEASED,
      materials: [{ materialId: 1, refKey: "ATY1", groupNo: 1, materialTypeCode: "ATY", materialTypeName: "ATY", suitableLine: "", denier: 1800,
        filament: 432, luster: "", shadeName: "JET BLACK", crossSection: "", trialCode: "", itemCode: "", sortOrder: 0,
        materialDisplayName: "ATY 1800/432 JET BLACK (server)", sources: [], positionX: 0, positionY: 0 }],
    }), vi.fn(), true)
    expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /add process/i })).not.toBeInTheDocument()
    expect(screen.getByLabelText("Material 1 Denier")).toBeDisabled()
    // Read-only shows the server name (KD-04 response-only field), not a client recomputation.
    expect(screen.getByTestId("material-name-ATY1")).toHaveTextContent("ATY 1800/432 JET BLACK (server)")
  })

  it("edits material sources (POY -> ATY), saves them and cleans up on removal (KD-11)", () => {
    const base = { suitableLine: "", denier: 500, filament: 72, luster: "", shadeName: "", crossSection: "", trialCode: "", itemCode: "", materialTypeName: "x",
      positionX: 0, positionY: 0, groupNo: 1, materialDisplayName: "" }
    const onSave = renderEditor(revision({
      materials: [
        { ...base, materialId: 1, refKey: "M1", materialTypeCode: "BASE_POY", sortOrder: 0, sources: [] },
        { ...base, materialId: 2, refKey: "M2", materialTypeCode: "ATY", sortOrder: 1, sources: [{ sourceRef: "M1", ends: 3, sortOrder: 0 }] },
      ],
    }))
    // Loaded sources are filled back in; a material cannot pick itself.
    const sel = screen.getByLabelText("Material 2 source 1") as HTMLSelectElement
    expect(sel.value).toBe("M1")
    expect((screen.getByLabelText("Material 2 source 1 ends") as HTMLInputElement).value).toBe("3")
    expect([...sel.options].map((o) => o.value)).toEqual(["", "M1"])
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(onSave.mock.calls[0][0].materials[1].sources).toEqual([{ sourceRef: "M1", ends: 3, sortOrder: 0 }])

    // Add a second source row, leave it empty -> client error; a cycle is also caught.
    fireEvent.click(screen.getByRole("button", { name: "Add source to material 1" }))
    type("Material 1 source 1", "M2")
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(screen.getByRole("alert")).toHaveTextContent(/cycle/)
    expect(onSave).toHaveBeenCalledTimes(1)
    type("Material 2 source 1 ends", "0")
    fireEvent.click(screen.getByRole("button", { name: "Remove source 1 of material 1" }))
    fireEvent.click(screen.getByRole("button", { name: /save draft/i }))
    expect(screen.getByRole("alert")).toHaveTextContent(/source ends must be 1..999/)

    // Removing the source material drops the source row that pointed at it.
    fireEvent.click(screen.getByRole("button", { name: "Remove material 1" }))
    expect(screen.queryByLabelText("Material 1 source 1")).not.toBeInTheDocument()
  })

  it("shows sources of a RELEASED revision without editing", () => {
    const base = { suitableLine: "", denier: 500, filament: 72, luster: "", shadeName: "", crossSection: "", trialCode: "", itemCode: "", materialTypeName: "x",
      positionX: 0, positionY: 0, groupNo: 1, materialDisplayName: "" }
    renderEditor(revision({
      status: KypRevisionStatus.KYP_REVISION_STATUS_RELEASED,
      materials: [
        { ...base, materialId: 1, refKey: "M1", materialTypeCode: "BASE_POY", sortOrder: 0, sources: [], materialDisplayName: "BASE POY 500/72" },
        { ...base, materialId: 2, refKey: "M2", materialTypeCode: "ATY", sortOrder: 1, sources: [{ sourceRef: "M1", ends: 3, sortOrder: 0 }] },
      ],
    }), vi.fn(), true)
    expect(screen.getByLabelText("Material 2 source 1")).toBeDisabled()
    expect(screen.getByLabelText("Material 2 source 1 ends")).toBeDisabled()
    expect(screen.queryByRole("button", { name: /add source/i })).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Material 1 source 1")).not.toBeInTheDocument()
  })
})
