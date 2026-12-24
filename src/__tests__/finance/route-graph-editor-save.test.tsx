// Route editor save flow — regression for "changing the ratio in the modal
// isn't saved / no Save button".
//
// Root cause: the ratio inputs were controlled/committing only values > 0 on
// every keystroke, so typing a ratio below 1 ("0" → "0." → "0.5") was
// rejected mid-way (and, for the stage panel's controlled input, snapped back
// to the old value) — the edit never reached the editor state, the dirty flag
// never flipped, and "Save draft" never appeared or saved the old value.
// After a successful save the editor also kept its stale local copy forever.
import { describe, it, expect, vi, beforeEach } from "vitest"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock("sonner", () => ({
  toast: { success: (m: string) => toastSuccess(m), error: (m: string) => toastError(m) },
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))
// Stand-in for React Flow (needs layout APIs jsdom lacks): one button per
// stage + RM edge wired to the same click callbacks the real canvas uses.
vi.mock("@/components/finance/cost-route/route-graph-flow", () => ({
  RouteGraphFlow: ({
    graph,
    onStageClick,
    onEdgeClick,
    onStagePositionChange,
    onAutoArrange,
    onAddRm,
  }: {
    graph: import("@/types/finance/cost-route").RouteGraph
    onStageClick?: (uid: string) => void
    onEdgeClick?: (uid: string) => void
    onStagePositionChange?: (uid: string, x: number, y: number) => void
    onAutoArrange?: () => void
    onAddRm?: (uid: string) => void
  }) => (
    <div>
      <button onClick={onAutoArrange}>auto-arrange</button>
      {graph.seqs.map((s) => (
        <div key={s.uid}>
          <button onClick={() => onStageClick?.(s.uid)}>stage {s.productCode}</button>
          <button onClick={() => onStagePositionChange?.(s.uid, 50, 60)}>drag {s.productCode}</button>
          <button onClick={() => onAddRm?.(s.uid)}>plus {s.productCode}</button>
          {s.rms.map((r) => (
            <button key={r.uid} onClick={() => onEdgeClick?.(r.uid)}>
              edge {r.routeRmName} ×{r.routeRmRatio}
            </button>
          ))}
        </div>
      ))}
    </div>
  ),
}))
vi.mock("@/components/finance/comboboxes/product-master-combobox", () => ({
  ProductMasterCombobox: ({ onChange, ...aria }: { onChange: (id: number, code: string, name: string) => void; "aria-describedby"?: string }) => (
    <>
      <button aria-describedby={aria["aria-describedby"]} onClick={() => onChange(400, "NEW-P", "New product")}>pick product</button>
      <button onClick={() => onChange(100, "ACY-1", "")}>pick head product</button>
      <button onClick={() => onChange(200, "P200", "")}>pick P200</button>
    </>
  ),
}))
vi.mock("@/components/finance/calc-jobs/calculate-button", () => ({ CalculateButton: () => null }))
vi.mock("@/components/finance/cost-route/linked-requests-sheet", () => ({ LinkedRequestsSheet: () => null }))
vi.mock("@/components/finance/cost-route/duplicate-route-dialog", () => ({ DuplicateRouteDialog: () => null }))

import { RouteGraphEditor } from "@/components/finance/cost-route/route-graph-editor"
import { TooltipProvider } from "@/components/ui/tooltip"

type RawGraph = {
  head: Record<string, unknown>
  seqs: { seqId: number; rms: Record<string, unknown>[]; [k: string]: unknown }[]
}

function serverGraph(status = "DRAFT"): RawGraph {
  return {
    head: { headId: 7, productSysId: 100, productCode: "ACY-1", routingStatus: status, version: 1 },
    seqs: [
      {
        seqId: 10, headId: 7, productSysId: 100, productCode: "ACY-1", routeLevel: 1, routeSeq: 1,
        rms: [
          { rmId: 1, seqId: 10, rmType: "GROUP", rmGroupCode: "OIL", routeRmName: "Oil", routeRmRatio: 1, effectiveRatio: 1 },
          {
            rmId: 2, seqId: 10, rmType: "PRODUCT", rmProductSysId: 200, routeRmName: "POY", routeRmRatio: 1,
            computedRatio: 0.9, ratioSource: "DENIER", denier: 150,
          },
        ],
      },
    ],
  }
}

let db: RawGraph
let failSave: string | null
let sourceGraph: RawGraph
/** When set, the save response waits for it (an in-flight save). */
let saveGate: Promise<void> | null
const saves: RawGraph[] = []
const completes: number[] = []

function json(body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }))
}

beforeEach(() => {
  vi.clearAllMocks()
  Element.prototype.scrollIntoView = vi.fn()
  db = serverGraph()
  failSave = null
  saveGate = null
  saves.length = 0
  completes.length = 0
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (url.includes("/graph") && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { graph: RawGraph }
        saves.push(body.graph)
        if (failSave) return json({ base: { isSuccess: false, message: failSave } })
        // Persist what was sent (ratio per rmId) like the real SaveGraph.
        for (const s of db.seqs) {
          for (const r of s.rms) {
            const sent = body.graph.seqs.flatMap((x) => x.rms).find((x) => x.rmId === r.rmId)
            if (sent) r.routeRmRatio = sent.routeRmRatio
          }
        }
        return (saveGate ?? Promise.resolve()).then(() => json({ base: { isSuccess: true }, data: db }))
      }
      if (url.includes("/routes/9/graph")) return json({ base: { isSuccess: true }, data: sourceGraph })
      if (url.includes("status=COMPLETE")) {
        const head = { ...sourceGraph.head, levelCount: 1, rmCount: 1 }
        return json({ base: { isSuccess: true }, data: [head] })
      }
      if (url.includes("/graph")) return json({ base: { isSuccess: true }, data: db })
      if (url.includes("/complete")) {
        completes.push(Number(url.match(/routes\/(\d+)/)?.[1]))
        db.head.routingStatus = "COMPLETE"
        return json({ base: { isSuccess: true }, data: db.head })
      }
      return json({ base: { isSuccess: true }, data: [] })
    }),
  )
})

function renderEditor() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  )
  return { qc, ...render(<RouteGraphEditor headId={7} />, { wrapper: Wrapper }) }
}

describe("RouteGraphEditor ratio save flow", () => {
  it("edge panel: typing a ratio below 1 updates state, shows Save draft and persists routeRmRatio", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /edge Oil/ }))

    const input = screen.getByLabelText(/ratio per output unit/i)
    await user.clear(input)
    await user.type(input, "0.25")
    expect(input).toHaveValue(0.25)

    const save = await screen.findByRole("button", { name: /save draft/i })
    await user.click(save)

    await waitFor(() => expect(saves).toHaveLength(1))
    const oil = saves[0].seqs[0].rms.find((r) => r.rmId === 1)!
    expect(oil.routeRmRatio).toBe(0.25)
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Route graph saved"))
    // Reload shows the persisted value and the local copy is dropped.
    expect(await screen.findByRole("button", { name: "edge Oil ×0.25" })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument())
  })

  it("stage panel: INPUT row ratio is editable below 1, denier row stays read-only", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /stage ACY-1/ }))

    const inputs = screen.getAllByRole("spinbutton")
    expect(inputs).toHaveLength(1) // denier POY line has no input
    expect(screen.getByText("Denier")).toBeInTheDocument()

    await user.clear(inputs[0])
    await user.type(inputs[0], "0.05")
    expect(inputs[0]).toHaveValue(0.05)

    await user.click(await screen.findByRole("button", { name: /save draft/i }))
    await waitFor(() => expect(saves).toHaveLength(1))
    const sent = saves[0].seqs[0].rms
    expect(sent.find((r) => r.rmId === 1)!.routeRmRatio).toBe(0.05)
    // Denier line keeps its stored ratio; computed value never leaks into it.
    expect(sent.find((r) => r.rmId === 2)!.routeRmRatio).toBe(1)
  })

  it("denier edge panel input is disabled", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /edge POY/ }))
    expect(screen.getByLabelText(/ratio per output unit/i)).toBeDisabled()
  })

  it("surfaces a save error as a toast and keeps the edit for retry", async () => {
    const user = userEvent.setup()
    failSave = "route is locked"
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /edge Oil/ }))
    const input = screen.getByLabelText(/ratio per output unit/i)
    await user.clear(input)
    await user.type(input, "2")
    await user.click(await screen.findByRole("button", { name: /save draft/i }))
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("route is locked"))
    expect(screen.getByRole("button", { name: /save draft/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "edge Oil ×2" })).toBeInTheDocument()
  })

  it("Mark complete saves pending edits first", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /edge Oil/ }))
    const input = screen.getByLabelText(/ratio per output unit/i)
    await user.clear(input)
    await user.type(input, "3")
    await user.click(screen.getByRole("button", { name: /mark complete/i }))
    await waitFor(() => expect(completes).toEqual([7]))
    expect(saves).toHaveLength(1)
    expect(saves[0].seqs[0].rms.find((r) => r.rmId === 1)!.routeRmRatio).toBe(3)
  })

  it("blur on an invalid draft restores the committed value", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /edge Oil/ }))
    const panel = screen.getByLabelText(/ratio per output unit/i).closest("div")!
    const input = within(panel).getByRole("spinbutton")
    await user.clear(input)
    await user.tab()
    expect(input).toHaveValue(1)
    expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument()
  })
})

function stage(seqId: number, productSysId: number, routeLevel: number, routeSeq: number, rms: Record<string, unknown>[] = []) {
  return { seqId, headId: 7, productSysId, productCode: `P${productSysId}`, routeLevel, routeSeq, rms }
}

describe("RouteGraphEditor stage replace flow", () => {
  it("delete the old POY stage, attach another route, save", async () => {
    db.seqs = [
      stage(10, 100, 1, 1, [{ rmId: 2, seqId: 10, rmType: "PRODUCT", rmProductSysId: 200, routeRmRatio: 1 }]),
      stage(11, 200, 2, 1, [{ rmId: 3, seqId: 11, rmType: "GROUP", rmGroupCode: "CHIP", routeRmRatio: 1 }]),
    ]
    sourceGraph = {
      head: { headId: 9, productSysId: 300, productCode: "NEW-POY", routingStatus: "COMPLETE" },
      seqs: [
        { ...stage(90, 300, 1, 1, [{ rmId: 8, seqId: 90, rmType: "GROUP", rmGroupCode: "CHIP2", routeRmRatio: 1 }]), headId: 9 },
      ],
    }
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: "Cards" }))
    await user.click(screen.getAllByTitle("Remove stage")[1])
    expect(screen.getByText("No inputs.")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /add rm input/i }))
    await user.click(screen.getByRole("button", { name: /attach an existing route/i }))
    await user.click(await screen.findByText("NEW-POY"))
    await screen.findByText("P300")
    await user.click(screen.getByRole("button", { name: /attach route/i }))
    await user.click(await screen.findByRole("button", { name: /save draft/i }))

    await waitFor(() => expect(saves).toHaveLength(1))
    const sent = saves[0].seqs
    expect(sent.map((s) => [s.productSysId, s.routeLevel])).toEqual([[100, 1], [300, 2]])
    expect(sent[0].rms).toEqual([expect.objectContaining({ rmType: "PRODUCT", rmProductSysId: 300 })])
    expect(sent[1].rms).toEqual([expect.objectContaining({ rmType: "GROUP", rmGroupCode: "CHIP2" })])
  })

  it("attach reuses a product that already has a stage, and says so", async () => {
    db.seqs = [
      stage(10, 100, 1, 1, [{ rmId: 2, seqId: 10, rmType: "PRODUCT", rmProductSysId: 200, routeRmRatio: 1 }]),
      stage(11, 200, 2, 1, [{ rmId: 3, seqId: 11, rmType: "GROUP", rmGroupCode: "CHIP", routeRmRatio: 1 }]),
    ]
    sourceGraph = {
      head: { headId: 9, productSysId: 300, productCode: "SRC", routingStatus: "COMPLETE" },
      seqs: [
        stage(90, 300, 1, 1, [{ rmId: 8, seqId: 90, rmType: "PRODUCT", rmProductSysId: 200, routeRmRatio: 1 }]),
        stage(91, 200, 2, 1, [{ rmId: 9, seqId: 91, rmType: "GROUP", rmGroupCode: "OTHER", routeRmRatio: 1 }]),
      ],
    }
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: "plus P100" }))
    await user.click(screen.getByRole("button", { name: /attach an existing route/i }))
    await user.click(await screen.findByText("SRC"))
    expect(await screen.findByText(/already in this route, so reused/i)).toHaveTextContent("P200")
    await user.click(screen.getByRole("button", { name: /attach route/i }))
    await user.click(await screen.findByRole("button", { name: /save draft/i }))

    await waitFor(() => expect(saves).toHaveLength(1))
    expect(saves[0].seqs.map((s) => [s.seqId, s.productSysId, s.routeLevel])).toEqual([[10, 100, 1], [11, 200, 3], [0, 300, 2]])
    expect(saves[0].seqs[1].rms.map((r) => r.rmGroupCode)).toEqual(["CHIP"])
    expect(saves[0].seqs[0].rms.map((r) => r.rmProductSysId)).toEqual([200, 300])
  })

  it("add stage after removing a sibling takes max routeSeq + 1", async () => {
    db.seqs = [stage(10, 100, 1, 1), stage(11, 200, 2, 1), stage(12, 201, 2, 2)]
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: "Cards" }))
    await user.click(screen.getAllByTitle("Remove stage")[1])

    await user.click(screen.getByRole("button", { name: /^add stage$/i }))
    const dialog = await screen.findByRole("dialog")
    const level = within(dialog).getByLabelText(/route level/i)
    await user.clear(level) // empty input falls back to 1
    await user.type(level, "2", { initialSelectionStart: 0, initialSelectionEnd: 1 })
    expect(level).toHaveValue(2)
    await user.click(within(dialog).getByRole("button", { name: "pick product" }))
    await user.click(within(dialog).getByRole("button", { name: /^add stage$/i }))
    await user.click(await screen.findByRole("button", { name: /save draft/i }))

    await waitFor(() => expect(saves).toHaveLength(1))
    expect(saves[0].seqs.map((s) => [s.productSysId, s.routeLevel, s.routeSeq])).toContainEqual([400, 2, 3])
  })
})

describe("RouteGraphEditor position autosave", () => {
  const settle = () => act(() => new Promise((r) => setTimeout(r, 900)))

  it("autosaves a position-only change", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: "drag ACY-1" }))
    await waitFor(() => expect(saves).toHaveLength(1), { timeout: 2000 })
    expect(saves[0].seqs[0]).toMatchObject({ positionX: 50, positionY: 60 })
  })

  it("does not autosave unsaved edits along with a drag or auto-arrange", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: "drag ACY-1" }))
    // The edit lands after the autosave was scheduled, before it fires.
    await user.click(screen.getByRole("button", { name: /edge Oil/ }))
    await user.click(screen.getByRole("button", { name: /remove/i }))
    await settle()
    await user.click(screen.getByRole("button", { name: "auto-arrange" }))
    await settle()
    expect(saves).toHaveLength(0)

    await user.click(screen.getByRole("button", { name: /save draft/i }))
    await waitFor(() => expect(saves).toHaveLength(1))
    expect(saves[0].seqs[0].rms).toHaveLength(1)

    // Everything is saved, so a drag autosaves again.
    await waitFor(() => expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument())
    await user.click(screen.getByRole("button", { name: "drag ACY-1" }))
    await waitFor(() => expect(saves).toHaveLength(2), { timeout: 2000 })
  })
})

describe("RouteGraphEditor edits during a save", () => {
  it("keeps the ids the server gave to new rows", async () => {
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /^add stage$/i }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "pick product" }))
    await user.click(within(dialog).getByRole("button", { name: /^add stage$/i }))

    let release = () => {}
    saveGate = new Promise((r) => (release = r))
    await user.click(await screen.findByRole("button", { name: /save draft/i }))
    await waitFor(() => expect(saves).toHaveLength(1))
    db.seqs.push(stage(50, 400, 2, 1))

    await user.click(screen.getByRole("button", { name: /edge Oil/ }))
    const input = screen.getByLabelText(/ratio per output unit/i)
    await user.clear(input)
    await user.type(input, "2")
    release()
    await user.click(await screen.findByRole("button", { name: /save draft/i }))

    await waitFor(() => expect(saves).toHaveLength(2))
    expect(saves[1].seqs.map((s) => [s.productSysId, s.seqId])).toEqual([[100, 10], [400, 50]])
    expect(saves[1].seqs[0].rms[0].routeRmRatio).toBe(2)
  })
})

describe("RouteGraphEditor refetch while the Add RM dialog is open", () => {
  async function openAndPick(user: ReturnType<typeof userEvent.setup>) {
    db.seqs = [stage(10, 100, 1, 1), stage(11, 200, 2, 1), stage(12, 300, 3, 1)]
    const { qc } = renderEditor()
    await user.click(await screen.findByRole("button", { name: "plus P200" }))
    await user.click(screen.getAllByRole("combobox")[1])
    await user.click(await screen.findByRole("option", { name: /P300/ }))
    return () => act(() => qc.invalidateQueries({ queryKey: ["finance", "cost-route", "graph"] }))
  }

  it("adds the input to the stage it was opened for", async () => {
    const user = userEvent.setup()
    const refetch = await openAndPick(user)
    db.seqs = [db.seqs[1], db.seqs[0], db.seqs[2]] // other order, fresh uids
    await refetch()
    await user.click(screen.getByRole("button", { name: /^add input$/i }))
    await user.click(await screen.findByRole("button", { name: /save draft/i }))
    await waitFor(() => expect(saves).toHaveLength(1))
    expect(saves[0].seqs.filter((s) => s.rms.length > 0).map((s) => s.seqId)).toEqual([11])
  })

  it("says so when that stage is gone, and changes nothing", async () => {
    const user = userEvent.setup()
    const refetch = await openAndPick(user)
    db.seqs = [db.seqs[0], db.seqs[2]]
    await refetch()
    await user.click(screen.getByRole("button", { name: /^add input$/i }))
    expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/no longer in this route/i))
    expect(screen.queryByRole("button", { name: /save draft/i })).not.toBeInTheDocument()
  })
})

describe("Add stage validation", () => {
  async function openDialog(seqs: RawGraph["seqs"]) {
    db.seqs = seqs
    const user = userEvent.setup()
    renderEditor()
    await user.click(await screen.findByRole("button", { name: /^add stage$/i }))
    const dialog = within(await screen.findByRole("dialog"))
    const level = dialog.getByLabelText(/route level/i)
    const add = dialog.getByRole("button", { name: /^add stage$/i })
    const pick = (name: string) => user.click(dialog.getByRole("button", { name }))
    const setLevel = (v: number) => fireEvent.change(level, { target: { value: String(v) } })
    return { dialog, level, add, pick, setLevel }
  }

  it("refuses a level gap and a second level-1 stage, with the reason on the level field", async () => {
    const { level, add, pick, setLevel } = await openDialog([stage(10, 100, 1, 1), stage(11, 200, 2, 1)])
    await pick("pick product")
    expect(add).toBeEnabled() // default: next free level

    setLevel(4)
    expect(add).toBeDisabled()
    expect(level).toHaveAccessibleDescription(/level 3 or lower/i)

    setLevel(1)
    expect(add).toBeDisabled()
    expect(level).toHaveAccessibleDescription(/level 1 already has a stage/i)

    setLevel(2)
    expect(add).toBeEnabled()
  })

  it("refuses a product that already has a stage", async () => {
    const { dialog, add, pick } = await openDialog([stage(10, 100, 1, 1), stage(11, 200, 2, 1)])
    await pick("pick P200")
    expect(add).toBeDisabled()
    expect(dialog.getByRole("button", { name: "pick product" })).toHaveAccessibleDescription(/already has a stage/i)
  })

  it("only accepts the route's own product at level 1, and only there", async () => {
    // Level 1 is missing and levels 2-3 are skipped: such a route still opens.
    const { dialog, add, pick, setLevel } = await openDialog([stage(11, 200, 4, 1)])
    setLevel(1)
    await pick("pick product")
    expect(add).toBeDisabled()
    expect(dialog.getByText(/level 1 must produce/i)).toBeInTheDocument()

    await pick("pick head product")
    expect(add).toBeEnabled()

    setLevel(3)
    expect(add).toBeDisabled()
    expect(dialog.getByText(/can only be at level 1/i)).toBeInTheDocument()
  })
})
