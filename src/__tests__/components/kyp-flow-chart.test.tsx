// KYP flow chart component (K008): read-only has no auto arrange, a DRAFT does and reports the new positions.
import { describe, it, expect, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

import { KypFlowChart } from "@/components/finance/kyp/flow"
import { buildKypFlow } from "@/components/finance/kyp/flow/kyp-flow-graph"
import { realKypState } from "../fixtures/kyp-real-fixtures"
import { autoArrangePositions, stepNodeId } from "@/components/finance/kyp/flow/kyp-flow-layout"
import { KypSourceType, newMaterial, newStep, type KypEditorState } from "@/types/finance/kyp"

function state(): KypEditorState {
  const m = { ...newMaterial([], 1, "DTY"), refKey: "M1", denier: 300, filament: 96 }
  const a = { ...newStep([]), uid: "u1", label: "A", processTypeCode: "PLY",
    inputs: [{ sourceType: KypSourceType.KYP_SOURCE_TYPE_MATERIAL, sourceRef: "M1", position: 0, ends: 2, sortOrder: 0 }] }
  return {
    header: { classificationCode: "", developmentDate: "", productDescription: "", productDescDisplay: "", srNo: "", customerCode: "", customerName: "" },
    materials: [m], steps: [a], packing: { finalDescription: "", packingWeightKg: "", positionX: 0, positionY: 0 }, notes: "",
  }
}

describe("KypFlowChart", () => {
  it("DRAFT: auto arrange reports the layout positions of every node", () => {
    const onPositionsChange = vi.fn()
    const s = state()
    render(<KypFlowChart state={s} materialTypes={[]} processTypes={[]} readOnly={false} onPositionsChange={onPositionsChange} />)
    fireEvent.click(screen.getByRole("button", { name: /auto arrange/i }))
    expect(onPositionsChange).toHaveBeenCalledWith(autoArrangePositions(s.materials, s.steps))
    expect(Object.keys(onPositionsChange.mock.calls[0][0])).toContain(stepNodeId("u1"))
  })

  it("read-only: no auto arrange button", () => {
    render(<KypFlowChart state={state()} materialTypes={[]} processTypes={[]} readOnly onPositionsChange={vi.fn()} />)
    expect(screen.getByTestId("kyp-flow-chart")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /auto arrange/i })).not.toBeInTheDocument()
  })

  it("VELOURA: the A1 -> C line is rendered as a detour next to the direct lines (K018)", () => {
    const { container } = render(<KypFlowChart state={realKypState("veloura")} materialTypes={[]} processTypes={[]} readOnly />)
    // the canvas has no layout size in jsdom, so check the model the canvas draws from
    expect(container.querySelector('[data-testid="kyp-flow-chart"]')).toBeInTheDocument()
    const flow = buildKypFlow(realKypState("veloura"), { materialTypes: [], processTypes: [] })
    expect([...flow.routes.values()].filter((r) => r.kind === "detour")).toHaveLength(1)
  })
})
