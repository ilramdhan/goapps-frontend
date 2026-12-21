// KYP flow chart routing (K018): a line that jumps over a layer goes around the nodes in between, never through a node,
// and no two lines end on the same point. Uses the real KYPs of the local database (VELOURA: C takes B and A1).
import { describe, it, expect } from "vitest"

import { buildKypFlow } from "@/components/finance/kyp/flow/kyp-flow-graph"
import { polylineHitsRect, routeKypEdges, type Rect } from "@/components/finance/kyp/flow/kyp-flow-route"
import { stepNodeId } from "@/components/finance/kyp/flow/kyp-flow-layout"
import { FLOW_OWN_PAGE_SCALE, measureKypPrintFlow } from "@/components/finance/kyp/print"
import { printMaterialTypes, printProcessTypes } from "../fixtures/kyp-print-fixtures"
import { realKypState, type RealKypName } from "../fixtures/kyp-real-fixtures"

const NAMES: RealKypName[] = ["veloura", "sparta", "belmont", "stage", "helios2", "helios2kd11"]
const build = (n: RealKypName, wrap = false) =>
  buildKypFlow(realKypState(n), { materialTypes: printMaterialTypes, processTypes: printProcessTypes, wrap: wrap ? { pageW: 1062, pageH: 640 } : undefined })
const uidOf = (n: RealKypName, label: string) => realKypState(n).steps.find((s) => s.label === label)!.uid

describe("routeKypEdges", () => {
  it("VELOURA: A1 -> C is a detour around B (and B -> C stays direct)", () => {
    const f = build("veloura")
    const a1c = f.routes.get(`e:${stepNodeId(uidOf("veloura", "A1"))}>${stepNodeId(uidOf("veloura", "C"))}`)!
    const bc = f.routes.get(`e:${stepNodeId(uidOf("veloura", "B"))}>${stepNodeId(uidOf("veloura", "C"))}`)!
    expect(a1c.kind).toBe("detour")
    expect(bc.kind).toBe("direct")
    const b = f.nodes.find((n) => n.id === stepNodeId(uidOf("veloura", "B")))!
    const rect: Rect = { x: b.position.x, y: b.position.y, w: b.width, h: b.height }
    expect(polylineHitsRect(a1c.points, rect, 2)).toBe(false)
  })

  for (const n of NAMES) {
    for (const wrap of [false, true]) {
      it(`${n}${wrap ? " (wrapped for print)" : ""}: no line crosses a node, no two lines end on one point`, () => {
        const f = build(n, wrap)
        expect(f.routes.size).toBe(f.edges.length)
        for (const e of f.edges) {
          const r = f.routes.get(e.id)!
          for (const node of f.nodes) {
            if (node.id === e.source || node.id === e.target) continue
            const rect: Rect = { x: node.position.x, y: node.position.y, w: node.width, h: node.height }
            expect(polylineHitsRect(r.points, rect, 1), `${e.id} through ${node.id}`).toBe(false)
          }
        }
        const ends = [...f.routes.values()].map((r) => `${r.end.x},${Math.round(r.end.y)}`)
        expect(new Set(ends).size).toBe(ends.length)
        const starts = [...f.routes.values()].map((r) => `${r.start.x},${Math.round(r.start.y)}`)
        expect(new Set(starts).size).toBe(starts.length)
      })
    }
  }

  it("two detours over the same span use different lanes", () => {
    const rects = new Map<string, Rect>([
      ["a", { x: 0, y: 100, w: 100, h: 50 }], ["m", { x: 200, y: 100, w: 100, h: 50 }],
      ["b", { x: 400, y: 100, w: 100, h: 50 }], ["c", { x: 600, y: 100, w: 100, h: 50 }],
    ])
    const r = routeKypEdges(rects, [{ id: "ab", source: "a", target: "b" }, { id: "ac", source: "a", target: "c" }])
    const lane = (id: string) => r.get(id)!.points[2].y
    expect(r.get("ab")!.kind).toBe("detour")
    expect(r.get("ac")!.kind).toBe("detour")
    expect(lane("ab")).not.toBe(lane("ac"))
  })

  it("a dragged node is routed around too (the route follows the boxes)", () => {
    const rects = new Map<string, Rect>([
      ["a", { x: 0, y: 0, w: 100, h: 50 }], ["m", { x: 200, y: 400, w: 100, h: 50 }], ["b", { x: 400, y: 0, w: 100, h: 50 }],
    ])
    expect(routeKypEdges(rects, [{ id: "ab", source: "a", target: "b" }]).get("ab")!.kind).toBe("direct")
    rects.set("m", { x: 200, y: 0, w: 100, h: 50 })
    expect(routeKypEdges(rects, [{ id: "ab", source: "a", target: "b" }]).get("ab")!.kind).toBe("detour")
  })
})

describe("print page split (K018)", () => {
  it("long chains (VELOURA, SPARTA, BELMONT) get their own flow page; HELIOS-2 and STAGE stay on page 1", () => {
    const own = Object.fromEntries(NAMES.map((n) => {
      return [n, measureKypPrintFlow(realKypState(n), printMaterialTypes, printProcessTypes)]
    }))
    expect(own.veloura.ownPage).toBe(true)
    expect(own.sparta.ownPage).toBe(true)
    expect(own.belmont.ownPage).toBe(true)
    expect(own.stage.ownPage).toBe(false)
    expect(own.helios2.ownPage).toBe(false)
    expect(own.helios2kd11.ownPage).toBe(false)
    // the threshold sits between the measured scales
    for (const n of ["veloura", "sparta", "belmont"] as const) expect(own[n].scale).toBeLessThan(FLOW_OWN_PAGE_SCALE)
    for (const n of ["stage", "helios2", "helios2kd11"] as const) expect(own[n].scale).toBeGreaterThan(FLOW_OWN_PAGE_SCALE)
  })
})
