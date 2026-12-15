/**
 * MbSpinDetailClient (P5-T1, P5-T2, P5-T3) — the MB Spin detail page.
 *
 * Covers:
 *   - loading: a lightweight "Loading…" PageHeader (mirrors mb-recipe's detail-client)
 *   - populated: identity fields + LDR block + status badge render from real data
 *   - empty/not-found: an <EmptyState>, never a bare "No data" string
 *   - P5-T2 lineage: sibling MB Spins (same mbsMbhId) list with LDR type/value,
 *     since MBSpin has no true parent-spin field (see detail-client.tsx's
 *     "KNOWN LIMITATION" comment) — an empty-siblings message when there are none
 *   - P5-T3 actions: Edit/Delete always shown, Duplicate gated on
 *     finance.yarnmaster.mbspin.create (mirrors mb-spin-table.tsx exactly)
 *
 * The detail/siblings hooks are mocked directly rather than via MSW — same
 * pattern already used by mb-recipe-detail-unlock-reason.test.tsx for its
 * sibling detail-client, which mocks useMBHead rather than hitting the network.
 */
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen } from "@/__tests__/utils"
import userEvent from "@testing-library/user-event"

type MbSpinStub = Record<string, unknown>

const mbSpinState: { value: MbSpinStub | null; isLoading: boolean; siblings: MbSpinStub[] } = {
  value: null,
  isLoading: false,
  siblings: [],
}

const permissionState: { hasPermission: (code: string) => boolean } = {
  hasPermission: () => true,
}

const SPIN_ID = "66666666-6666-6666-6666-666666666666"
const MBH_ID = "77777777-7777-7777-7777-777777777777"

const BASE_SPIN: MbSpinStub = {
  mbsId: SPIN_ID,
  mbsMbhId: MBH_ID,
  mbsMgtName: "Spin Mgt Name",
  mbsMbCosting: "MBS-2026-001",
  mbsShadeCode: "SC-1",
  mbsShadeName: "Navy Blue",
  mbsCrossSection: "Round",
  mbsDenier: 150.5,
  mbsFilament: 48,
  mbsDozing: 1.2,
  mbsVsNumber: "VS-1",
  mbsStatus: "Spinning",
  mbsFinalProduct: "FP-1",
  mbsLdrType: "CALCULATED",
  mbsLdrCalculatedPct: 3.5,
  mbsLdrAdjustmentPct: 0.5,
}

const unsupersedeMutate = vi.fn()
const mockPush = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), refresh: vi.fn() }),
}))

vi.mock("@/providers/permission-provider", () => ({
  usePermissionContext: () => ({ hasPermission: permissionState.hasPermission }),
}))

vi.mock("@/hooks/finance/use-mb-spin", () => ({
  useMBSpinDetail: () => ({
    data: mbSpinState.value ? { data: mbSpinState.value, isSuccess: true, message: "" } : undefined,
    isLoading: mbSpinState.isLoading,
  }),
  useMBSpinSiblings: () => ({ data: mbSpinState.siblings }),
  useUnsupersedeMBSpin: () => ({
    isPending: false,
    mutate: (_in: unknown, opts?: { onSuccess?: (r: unknown) => void }) => {
      unsupersedeMutate(_in)
      opts?.onSuccess?.({
        paramsReverted: 3,
        skipped: [{ cppValueId: 1, productSysId: 9, productCode: "P-9", paramCode: "MB_SP_CODE", reason: "manually changed" }],
      })
    },
  }),
}))

// Only the identity/lineage/action-bar rendering is under test — the dialogs'
// own behavior is covered by their own test files (mb-spin-form-dialog.test.tsx,
// mb-spin-duplicate-dialog.test.tsx). Stub each with a visible marker so tests
// can assert an "open" dialog rendered, without depending on internal dialog markup.
vi.mock("@/components/finance/mb-spin", () => ({
  MBSpinFormDialog: ({ open }: { open: boolean }) => (open ? <div>edit-dialog-open</div> : null),
  MBSpinDeleteDialog: ({ open, onSuccess }: { open: boolean; onSuccess?: () => void }) =>
    open ? (
      <div>
        delete-dialog-open
        <button onClick={onSuccess}>confirm-delete</button>
      </div>
    ) : null,
  MBSpinDuplicateDialog: ({ open }: { open: boolean }) => (open ? <div>duplicate-dialog-open</div> : null),
  MBSpinFgEditDialog: ({ open }: { open: boolean }) => (open ? <div>fg-edit-dialog-open</div> : null),
  MBSpinReplaceDialog: ({ open }: { open: boolean }) => (open ? <div>replace-dialog-open</div> : null),
}))

import MbSpinDetailClient from "@/app/(dashboard)/finance/yarn-master/mb-spins/[id]/detail-client"

afterEach(() => {
  mbSpinState.value = null
  mbSpinState.isLoading = false
  mbSpinState.siblings = []
  permissionState.hasPermission = () => true
  mockPush.mockClear()
})

describe("MbSpinDetailClient", () => {
  it("renders a loading state while the detail query is in flight", () => {
    mbSpinState.isLoading = true
    render(<MbSpinDetailClient id={SPIN_ID} />)

    expect(screen.getByText("Loading…")).toBeInTheDocument()
  })

  it("renders an EmptyState (not a bare string) when the spin is not found", () => {
    mbSpinState.value = null
    mbSpinState.isLoading = false
    render(<MbSpinDetailClient id={SPIN_ID} />)

    expect(screen.getByText("MB Spin not found")).toBeInTheDocument()
    expect(screen.getByText("The requested MB Spin does not exist.")).toBeInTheDocument()
    expect(screen.getByText(/back to mb spin list/i)).toBeInTheDocument()
  })

  it("renders identity fields, status badge and the LDR block when data is present", () => {
    mbSpinState.value = BASE_SPIN
    render(<MbSpinDetailClient id={SPIN_ID} />)

    // Identity fields
    expect(screen.getAllByText("Spin Mgt Name").length).toBeGreaterThan(0)
    expect(screen.getAllByText("MBS-2026-001").length).toBeGreaterThan(0)
    expect(screen.getByText("SC-1")).toBeInTheDocument()
    expect(screen.getByText("Navy Blue")).toBeInTheDocument()
    expect(screen.getByText("Round")).toBeInTheDocument()
    expect(screen.getByText("150.5")).toBeInTheDocument()
    expect(screen.getByText("48")).toBeInTheDocument()
    expect(screen.getByText("VS-1")).toBeInTheDocument()
    expect(screen.getByText("FP-1")).toBeInTheDocument()

    // Status badge (generic type — free-text mbsStatus)
    expect(screen.getByText("Spinning")).toBeInTheDocument()

    // LDR block: calculated 3.5 + adjustment 0.5 = LDR Final 4
    expect(screen.getByText("3.5%")).toBeInTheDocument()
    expect(screen.getByText("0.5%")).toBeInTheDocument()
    expect(screen.getByText("4%")).toBeInTheDocument()
  })

  it("omits Lusture Code — MBSpin has no mbsLustureCode field (verified against the generated type)", () => {
    mbSpinState.value = BASE_SPIN
    render(<MbSpinDetailClient id={SPIN_ID} />)

    expect(screen.queryByText(/lusture/i)).not.toBeInTheDocument()
  })

  it("shows LDR Final and no Dozing fields; run LDR wins over calc+adj", () => {
    mbSpinState.value = { ...BASE_SPIN, mbsRunLdrPct: 7 }
    render(<MbSpinDetailClient id={SPIN_ID} />)

    expect(screen.getByText("LDR Final")).toBeInTheDocument()
    expect(screen.getByText("LDR Rencana")).toBeInTheDocument()
    expect(screen.queryByText("Dozing", { exact: true })).not.toBeInTheDocument()
    expect(screen.queryByText("Dozing Fixed")).not.toBeInTheDocument()
    expect(screen.queryByText("Effective (result)")).not.toBeInTheDocument()
    expect(screen.getAllByText("7%").length).toBe(2) // Run LDR + LDR Final
  })

  it("renders LDR fixed/actual states", () => {
    mbSpinState.value = { ...BASE_SPIN, mbsLdrIsFixed: true }
    const { unmount } = render(<MbSpinDetailClient id={SPIN_ID} />)
    expect(screen.getByText(/^Fixed \//)).toBeInTheDocument()
    unmount()

    mbSpinState.value = { ...BASE_SPIN, mbsLdrIsFixed: false }
    render(<MbSpinDetailClient id={SPIN_ID} />)
    expect(screen.getByText(/^Computed \//)).toBeInTheDocument()
  })

  describe("Lineage section (P5-T2)", () => {
    it("shows an empty-siblings message when no other spins share the same MB Head", () => {
      mbSpinState.value = BASE_SPIN
      mbSpinState.siblings = [BASE_SPIN] // hook returns the spin itself too — component filters it out
      render(<MbSpinDetailClient id={SPIN_ID} />)

      expect(screen.getByText("Lineage")).toBeInTheDocument()
      expect(screen.getByText("No other MB Spins under the same MB Head.")).toBeInTheDocument()
    })

    it("lists sibling spins (excluding itself) with their LDR type and effective LDR value", () => {
      mbSpinState.value = BASE_SPIN
      mbSpinState.siblings = [
        BASE_SPIN,
        {
          mbsId: "88888888-8888-8888-8888-888888888888",
          mbsMbhId: MBH_ID,
          mbsMgtName: "Sibling Spin A",
          mbsMbCosting: "MBS-2026-002",
          mbsLdrType: "ACTUAL",
          mbsLdrCalculatedPct: 2,
          mbsLdrAdjustmentPct: 1,
        },
      ]
      render(<MbSpinDetailClient id={SPIN_ID} />)

      expect(screen.getByText("Sibling Spin A")).toBeInTheDocument()
      expect(screen.getByText("MBS-2026-002")).toBeInTheDocument()
      // P7-T2 registered mbsLdrType's three values in status-colors.ts's
      // "generic" registry (previously empty, so it fell back to a raw
      // Title-Case prettify) — the ACTUAL badge now shows this fixed label.
      expect(screen.getByText("Terkunci (Aktual)")).toBeInTheDocument()
      expect(screen.getByText("3%")).toBeInTheDocument() // 2 + 1
      // The spin itself must not appear a second time in the lineage list
      expect(screen.queryByText("No other MB Spins under the same MB Head.")).not.toBeInTheDocument()
    })
  })

  describe("Action buttons & permissions (P5-T3)", () => {
    it("hides Edit and Delete when the user lacks mbspin.update / mbspin.delete", () => {
      permissionState.hasPermission = () => false
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      expect(screen.queryByRole("button", { name: /^edit$/i })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument()
    })

    it("shows Edit and Delete when the user holds mbspin.update / mbspin.delete", () => {
      permissionState.hasPermission = (code) =>
        code === "finance.yarnmaster.mbspin.update" || code === "finance.yarnmaster.mbspin.delete"
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      expect(screen.getByRole("button", { name: /^edit$/i })).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument()
    })

    it("hides Duplicate when the user lacks finance.yarnmaster.mbspin.create", () => {
      permissionState.hasPermission = (code) => code !== "finance.yarnmaster.mbspin.create"
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      expect(screen.queryByRole("button", { name: /duplicate/i })).not.toBeInTheDocument()
    })

    it("shows Duplicate when the user holds finance.yarnmaster.mbspin.create", () => {
      permissionState.hasPermission = () => true
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      expect(screen.getByRole("button", { name: /duplicate/i })).toBeInTheDocument()
    })

    it("opens the edit dialog on Edit click", async () => {
      const user = userEvent.setup()
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      await user.click(screen.getByRole("button", { name: /^edit$/i }))
      expect(screen.getByText("edit-dialog-open")).toBeInTheDocument()
    })

    it("opens the duplicate dialog on Duplicate click", async () => {
      const user = userEvent.setup()
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      await user.click(screen.getByRole("button", { name: /duplicate/i }))
      expect(screen.getByText("duplicate-dialog-open")).toBeInTheDocument()
    })

    it("opens the delete dialog on Delete click and navigates back to the list on success", async () => {
      const user = userEvent.setup()
      mbSpinState.value = BASE_SPIN
      render(<MbSpinDetailClient id={SPIN_ID} />)

      await user.click(screen.getByRole("button", { name: /delete/i }))
      expect(screen.getByText("delete-dialog-open")).toBeInTheDocument()

      await user.click(screen.getByText("confirm-delete"))
      expect(mockPush).toHaveBeenCalledWith("/finance/yarn-master/mb-spins")
    })
  })

  describe("P7-T4 FG + supersede", () => {
    const SUPERSEDED = {
      ...BASE_SPIN,
      fgProductId: 5,
      fgProductCode: "FG-POY-1",
      fgProductName: "POY One",
      supersededBySpinId: "99999999-9999-9999-9999-999999999999",
      supersededBySpinCode: "MBS-NEW",
    }

    it("shows FG and superseded info and the Un-supersede button", () => {
      mbSpinState.value = SUPERSEDED
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.getByText(/FG-POY-1/)).toBeInTheDocument()
      expect(screen.getAllByText(/Superseded → MBS-NEW/).length).toBeGreaterThan(0)
      expect(screen.getByRole("button", { name: /un-supersede/i })).toBeInTheDocument()
    })

    it("hides Un-supersede when not superseded or without restore permission", () => {
      mbSpinState.value = BASE_SPIN
      const { unmount } = render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /un-supersede/i })).not.toBeInTheDocument()
      unmount()
      mbSpinState.value = SUPERSEDED
      permissionState.hasPermission = (c) => c !== "finance.yarnmaster.mbspin.restore"
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /un-supersede/i })).not.toBeInTheDocument()
    })

    it("confirms, then renders paramsReverted and skipped reasons", async () => {
      mbSpinState.value = SUPERSEDED
      const user = userEvent.setup()
      render(<MbSpinDetailClient id={SPIN_ID} />)
      await user.click(screen.getByRole("button", { name: /^un-supersede$/i }))
      await user.click(await screen.findByRole("button", { name: /confirm un-supersede/i }))
      expect(unsupersedeMutate).toHaveBeenCalledWith({ mbsId: SPIN_ID, mbhId: MBH_ID })
      expect(await screen.findByText(/Params reverted: 3/)).toBeInTheDocument()
      expect(screen.getByText(/manually changed/)).toBeInTheDocument()
    })
  })

  describe("manual FG edit (P8)", () => {
    it("shows Replace only for a live spin with update permission", async () => {
      mbSpinState.value = { ...BASE_SPIN }
      const { unmount } = render(<MbSpinDetailClient id={SPIN_ID} />)
      await userEvent.setup().click(screen.getByRole("button", { name: /Replace with/ }))
      expect(screen.getByText("replace-dialog-open")).toBeInTheDocument()
      unmount()
      for (const v of [{ mbsIsActive: false }, { supersededBySpinId: "x" }]) {
        mbSpinState.value = { ...BASE_SPIN, ...v }
        const r = render(<MbSpinDetailClient id={SPIN_ID} />)
        expect(screen.queryByRole("button", { name: /Replace with/ })).toBeNull()
        r.unmount()
      }
      mbSpinState.value = { ...BASE_SPIN }
      permissionState.hasPermission = (c) => c !== "finance.yarnmaster.mbspin.update"
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /Replace with/ })).toBeNull()
    })

    it("shows Link/Change FG for a live legacy spin with update permission and opens the dialog", async () => {
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: true, fgLinkSource: "MANUAL" }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      await userEvent.click(screen.getByRole("button", { name: /^(Link|Change) FG$/ }))
      expect(screen.getByText("fg-edit-dialog-open")).toBeInTheDocument()
    })

    it("hides Link/Change FG without the update permission", () => {
      permissionState.hasPermission = (c) => c !== "finance.yarnmaster.mbspin.update"
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: true }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /^(Link|Change) FG$/ })).not.toBeInTheDocument()
    })

    it("shows Link/Change FG for a root spin even when fgFollowsRecipe is true or source is RECIPE", () => {
      mbSpinState.value = {
        ...BASE_SPIN,
        mbsIsActive: true,
        fgLinkSource: "RECIPE",
        fgFollowsRecipe: true,
      }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.getByRole("button", { name: /^(Link|Change) FG$/ })).toBeInTheDocument()
      expect(screen.queryByText("FG follows recipe")).not.toBeInTheDocument()
    })

    it("hides Link/Change FG for a superseded spin", () => {
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: true, supersededBySpinId: "x" }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /^(Link|Change) FG$/ })).not.toBeInTheDocument()
    })

    it("labels the FG button Link FG + Not linked badge when no FG, Change FG when linked", () => {
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: true, fgProductId: 0 }
      const r = render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.getByRole("button", { name: "Link FG" })).toBeInTheDocument()
      expect(screen.getByText("Not linked")).toBeInTheDocument()
      r.unmount()
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: true, fgProductId: 9, fgProductCode: "POY1" }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.getByRole("button", { name: "Change FG" })).toBeInTheDocument()
    })

    it("shows a hint instead of a disabled button when the spin has no shade", () => {
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: true, mbsShadeCode: "" }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /^(Link|Change) FG$/ })).not.toBeInTheDocument()
      expect(screen.getByText("Set a shade first to link FG")).toBeInTheDocument()
    })

    it("hides Link/Change FG for an inactive spin", () => {
      mbSpinState.value = { ...BASE_SPIN, mbsIsActive: false }
      render(<MbSpinDetailClient id={SPIN_ID} />)
      expect(screen.queryByRole("button", { name: /^(Link|Change) FG$/ })).not.toBeInTheDocument()
    })
  })
})
