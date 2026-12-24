/**
 * Tests for AddRmDialog's B4 "Attach an existing route" splice mode
 * (route-graph-editor.tsx) — covers:
 *  - default mode renders the existing manual PRODUCT/GROUP fields
 *  - the mode toggle switches to the shared route-source-picker UI
 *  - picking a self-referencing source route (one that itself produces the
 *    target route's own head product) is rejected client-side with an
 *    inline error, mirroring the backend's ErrSelfReferencingRoute guard,
 *    and onAttachRoute is never called
 *  - picking a valid, non-self-referencing source route calls onAttachRoute
 *    with the fetched source graph
 */
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { CostRouteHead, CostRouteSeq, RouteGraph } from "@/types/finance/cost-route"

// ─── Module mocks ─────────────────────────────────────────────────────────────

let routesData: { items: CostRouteHead[]; total?: number } = { items: [] }
let graphData: RouteGraph | null = null
let graphError = false
const refetchGraph = vi.fn()
let rmGroups: { groupCode: string; groupName: string }[] = []

vi.mock("@/hooks/finance/use-cost-route", () => ({
  useRoutes: () => ({ data: routesData, isLoading: false }),
  useRouteGraph: () => ({ data: graphData, isLoading: false, isError: graphError, refetch: refetchGraph }),
}))

// AddRmDialog module also imports from use-rm-group (RmGroupCombobox, only
// rendered in manual/GROUP mode) — stub it so the module resolves cleanly.
vi.mock("@/hooks/finance/use-rm-group", () => ({
  useRMGroups: () => ({ data: { data: rmGroups }, isLoading: false }),
}))

// ─── Import under test (after mocks are registered) ───────────────────────────

import { AddRmDialog } from "@/components/finance/cost-route/route-graph-editor"

function baseHead(overrides: Partial<CostRouteHead> = {}): CostRouteHead {
  return {
    headId: 500,
    productSysId: 30,
    productCode: "SRC-A",
    productName: "Product A",
    routingStatus: "COMPLETE",
    version: 1,
    lockedBy: "",
    lockedAt: "",
    unlockedBy: "",
    unlockedAt: "",
    levelCount: 2,
    rmCount: 2,
    ...overrides,
  }
}

function renderDialog(
  onAttachRoute = vi.fn(),
  headProductSysId = 100,
  props: Partial<React.ComponentProps<typeof AddRmDialog>> = {},
) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <AddRmDialog
        open
        onClose={vi.fn()}
        stageLevel={1}
        upstreamProducts={[]}
        headProductSysId={headProductSysId}
        onAdd={vi.fn()}
        onAttachRoute={onAttachRoute}
        {...props}
      />
    </QueryClientProvider>,
  )
  return { onAttachRoute }
}

describe("AddRmDialog — B4 mode toggle + splice source picker", () => {
  beforeEach(() => {
    routesData = { items: [] }
    graphData = null
    graphError = false
    rmGroups = []
  })

  it("blocks a source route that has no level-1 stage", async () => {
    routesData = { items: [baseHead({ productCode: "NO-FG" })] }
    graphData = { head: baseHead(), seqs: [] }
    const { onAttachRoute } = renderDialog()

    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))
    await userEvent.click(screen.getByText("NO-FG"))
    await userEvent.click(await screen.findByRole("button", { name: /attach route/i }))

    expect(await screen.findByText(/no level-1/i)).toBeInTheDocument()
    expect(onAttachRoute).not.toHaveBeenCalled()
  })

  it("keeps Add input disabled when the picked RM group has an empty code", async () => {
    Element.prototype.scrollIntoView = vi.fn()
    rmGroups = [{ groupCode: "", groupName: "Nameless group" }]
    renderDialog()

    await userEvent.click(screen.getByLabelText("Source"))
    await userEvent.click(await screen.findByRole("option", { name: /GROUP/ }))
    await userEvent.click(screen.getAllByRole("combobox")[1])
    await userEvent.click(await screen.findByRole("option", { name: /Nameless group/ }))

    expect(screen.getByRole("button", { name: /add input/i })).toBeDisabled()
  })

  it("defaults to manual mode showing the PRODUCT/GROUP source select", () => {
    renderDialog()
    expect(screen.getByLabelText("Source")).toBeInTheDocument()
    expect(screen.getByLabelText(/ratio per output unit/i)).toBeInTheDocument()
  })

  it("switches to the shared route-source picker when 'Attach an existing route' is toggled", async () => {
    routesData = { items: [baseHead()] }
    renderDialog()

    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))

    expect(screen.getByText("SRC-A")).toBeInTheDocument()
    expect(screen.queryByLabelText("Source")).not.toBeInTheDocument()
  })

  it("rejects a self-referencing source route client-side and never calls onAttachRoute", async () => {
    // Target route's own head product is 100. Source route A's graph
    // includes a seq that itself produces product 100 -- a self-consuming
    // cycle once spliced in.
    routesData = { items: [baseHead({ headId: 500, productSysId: 30, productCode: "SELF-REF" })] }
    graphData = {
      head: baseHead({ headId: 500, productSysId: 30 }),
      seqs: [
        {
          uid: "1",
          seqId: 1,
          headId: 500,
          productSysId: 30,
          productCode: "SELF-REF",
          routeLevel: 1,
          routeSeq: 1,
          positionX: 0,
          positionY: 0,
          rms: [],
        },
        {
          uid: "2",
          seqId: 2,
          headId: 500,
          // Matches the TARGET route's own head product (100) -- cycle.
          productSysId: 100,
          productCode: "TARGET-FG",
          routeLevel: 2,
          routeSeq: 1,
          positionX: 0,
          positionY: 0,
          rms: [],
        },
      ],
    }

    const { onAttachRoute } = renderDialog(vi.fn(), 100)

    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))
    await userEvent.click(screen.getByText("SELF-REF"))

    await userEvent.click(await screen.findByRole("button", { name: /attach route/i }))

    expect(await screen.findByText(/can.t attach this route/i)).toBeInTheDocument()
    expect(onAttachRoute).not.toHaveBeenCalled()
  })

  it("accepts a non-self-referencing source route and calls onAttachRoute with the fetched graph", async () => {
    routesData = { items: [baseHead({ headId: 500, productSysId: 30, productCode: "OK-ROUTE" })] }
    graphData = {
      head: baseHead({ headId: 500, productSysId: 30 }),
      seqs: [
        {
          uid: "1",
          seqId: 1,
          headId: 500,
          productSysId: 30,
          productCode: "OK-ROUTE",
          routeLevel: 1,
          routeSeq: 1,
          positionX: 0,
          positionY: 0,
          rms: [],
        },
      ],
    }

    const { onAttachRoute } = renderDialog(vi.fn(), 100)

    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))
    await userEvent.click(screen.getByText("OK-ROUTE"))
    await userEvent.click(await screen.findByRole("button", { name: /attach route/i }))

    expect(onAttachRoute).toHaveBeenCalledWith(graphData)
  })
})

describe("AddRmDialog — inputs the stage already has", () => {
  const input = { rmId: 1, seqId: 1, parentProductSysId: 100, routeRmRatio: 1 }
  const stage: CostRouteSeq = {
    uid: "s", seqId: 1, headId: 1, productSysId: 100, routeLevel: 1, routeSeq: 1, positionX: 0, positionY: 0,
    rms: [
      { ...input, uid: "a", rmType: "PRODUCT", rmProductSysId: 200 },
      { ...input, uid: "b", rmType: "GROUP", rmGroupCode: "OIL" },
    ],
  }
  const p200 = { productSysId: 200, productCode: "P200", level: 2 }

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
  })

  it("does not offer an upstream product twice", async () => {
    renderDialog(vi.fn(), 100, { stage, upstreamProducts: [p200, { productSysId: 300, productCode: "P300", level: 2 }] })
    await userEvent.click(screen.getAllByRole("combobox")[1])
    expect(await screen.findByRole("option", { name: /P300/ })).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: /P200/ })).not.toBeInTheDocument()
  })

  it("says so when every upstream product is already an input", () => {
    renderDialog(vi.fn(), 100, { stage, upstreamProducts: [p200] })
    expect(screen.getByText(/already an input of this stage/i)).toBeInTheDocument()
    expect(screen.queryByText(/no upstream stages/i)).not.toBeInTheDocument()
  })

  it("warns about a repeated group but still allows it", async () => {
    rmGroups = [{ groupCode: "OIL", groupName: "Oil" }, { groupCode: "CHIP", groupName: "Chip" }]
    renderDialog(vi.fn(), 100, { stage })
    await userEvent.click(screen.getByLabelText("Source"))
    await userEvent.click(await screen.findByRole("option", { name: /GROUP/ }))
    await userEvent.click(screen.getAllByRole("combobox")[1])
    await userEvent.click(await screen.findByRole("option", { name: /CHIP/ }))
    expect(screen.queryByText(/group is already an input/i)).not.toBeInTheDocument()

    await userEvent.click(screen.getAllByRole("combobox")[1])
    await userEvent.click(await screen.findByRole("option", { name: /OIL/ }))
    expect(screen.getByText(/group is already an input/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /add input/i })).toBeEnabled()
  })
})

describe("route source picker", () => {
  beforeEach(() => {
    graphData = null
    graphError = false
  })

  it("says when the list is cut off", async () => {
    // The same mock answers both the COMPLETE and the LOCKED query.
    routesData = { items: [baseHead()], total: 30 }
    renderDialog()
    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))
    expect(screen.getByText("Showing the first 1 of 60 routes. Refine the search to find others.")).toBeInTheDocument()
  })

  it("stays quiet when everything is listed", async () => {
    routesData = { items: [baseHead()], total: 1 }
    renderDialog()
    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))
    expect(screen.queryByText(/showing the first/i)).not.toBeInTheDocument()
  })

  it("shows a load error with a retry and blocks attaching", async () => {
    routesData = { items: [baseHead()] }
    graphError = true
    renderDialog()
    await userEvent.click(screen.getByRole("button", { name: /attach an existing route/i }))
    await userEvent.click(screen.getByText("SRC-A"))
    expect(screen.getByText(/could not load this route/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /attach route/i })).toBeDisabled()
    await userEvent.click(screen.getByRole("button", { name: /try again/i }))
    expect(refetchGraph).toHaveBeenCalled()
  })
})
