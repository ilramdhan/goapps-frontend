import { describe, it, expect, vi, beforeAll } from "vitest"
import { render, screen } from "@/__tests__/utils"
import userEvent from "@testing-library/user-event"

const mutate = vi.fn()
const state: { preview: Record<string, unknown>; mutation: Record<string, unknown> } = {
  preview: {},
  mutation: {},
}

const PREVIEW = {
  oldSpin: { spinId: "o", spinCode: "OLD-SPIN", shadeCode: "S", headId: "h1", headCode: "HEAD-OLD" },
  newSpin: { spinId: "n", spinCode: "NEW-SPIN", shadeCode: "S", headId: "h2", headCode: "HEAD-NEW" },
  affectedProducts: [{ productSysId: 1, productCode: "FG-1", productName: "Fabric One", paramRows: 3, locked: true }],
  totalParamRows: 3,
  willDeactivateHead: true,
  willDeactivateProduct: false,
  warnings: ["careful"],
}

const listParams = vi.fn()

vi.mock("@/hooks/finance/use-mb-spin", () => ({
  useMBSpins: (p: unknown) => (listParams(p), {
    isLoading: false,
    data: {
      data: [
        { mbsId: "self", mbsMbhId: "h1", mbsMgtName: "Self", mbsShadeCode: "S", mbsIsActive: true },
        { mbsId: "n", mbsMbhId: "h2", mbsMgtName: "Target Spin", mbsShadeCode: " s ", mbsIsActive: true },
        { mbsId: "sh", mbsMbhId: "h1", mbsMgtName: "Same Head", mbsShadeCode: "S", mbsIsActive: true },
        { mbsId: "x", mbsMgtName: "Other Shade", mbsShadeCode: "Z", mbsIsActive: true },
      ],
    },
  }),
  usePreviewReplaceMBSpin: () => ({ isError: false, isFetching: false, ...state.preview }),
  useReplaceMBSpin: () => ({ isPending: false, isError: false, reset: vi.fn(), mutate, ...state.mutation }),
}))

import { MBSpinReplaceDialog } from "@/components/finance/mb-spin/mb-spin-replace-dialog"

const SPIN = { mbsId: "self", mbsMbhId: "h1", mbsMgtName: "Self", mbsShadeCode: "S", mbsIsActive: true } as never

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

async function pickTarget() {
  const user = userEvent.setup()
  await user.click(screen.getByRole("combobox"))
  expect(screen.queryByText("Other Shade")).toBeNull() // shade filter
  expect(screen.queryByText("Same Head")).toBeNull() // same head rejected by backend
  await user.click(await screen.findByText("Target Spin"))
  return user
}

describe("MBSpinReplaceDialog", () => {
  it("asks the server for every spin of the shade, not a search page", () => {
    render(<MBSpinReplaceDialog open onOpenChange={() => {}} mbSpin={SPIN} />)
    expect(listParams).toHaveBeenLastCalledWith(
      expect.objectContaining({ shadeCode: "S", search: undefined, pageSize: 100, includeSuperseded: false })
    )
  })

  it("renders preview and confirm calls mutation", async () => {
    state.preview = { data: PREVIEW }
    render(<MBSpinReplaceDialog open onOpenChange={() => {}} mbSpin={SPIN} />)
    expect(screen.getByText("Replace MB Spin")).toBeInTheDocument()
    const user = await pickTarget()
    expect(screen.getByText("OLD-SPIN")).toBeInTheDocument()
    expect(screen.getByText("NEW-SPIN")).toBeInTheDocument()
    expect(screen.getByText("FG-1")).toBeInTheDocument()
    expect(screen.getByText("Locked")).toBeInTheDocument()
    expect(screen.getByText("careful")).toBeInTheDocument()
    expect(screen.getByText("Old recipe will be deactivated")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Replace" }))
    expect(mutate).toHaveBeenCalledWith({ mbsId: "self", newMbsId: "n" }, expect.any(Object))
  })

  it("disables confirm and shows backend error when preview fails", async () => {
    state.preview = { isError: true, error: new Error("new spin is not ready") }
    render(<MBSpinReplaceDialog open onOpenChange={() => {}} mbSpin={SPIN} />)
    await pickTarget()
    expect(screen.getByTestId("replace-error")).toHaveTextContent("new spin is not ready")
    expect(screen.getByRole("button", { name: "Replace" })).toBeDisabled()
  })

  it("disables confirm before a target is picked", () => {
    state.preview = {}
    render(<MBSpinReplaceDialog open onOpenChange={() => {}} mbSpin={SPIN} />)
    expect(screen.getByRole("button", { name: "Replace" })).toBeDisabled()
  })
})
