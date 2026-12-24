import { describe, expect, it } from "vitest"

import { mergeSavedIds } from "@/components/finance/cost-route/route-save-merge"
import type { CostRouteRm, CostRouteSeq, RouteGraph } from "@/types/finance/cost-route"

const rm = (uid: string, rmId: number, seqId = 0): CostRouteRm => ({
  uid, rmId, seqId, parentProductSysId: 1, rmType: "GROUP", rmGroupCode: "G", routeRmRatio: 1,
})
const seq = (uid: string, seqId: number, routeLevel: number, routeSeq: number, rms: CostRouteRm[] = []): CostRouteSeq => ({
  uid, seqId, headId: 1, productSysId: routeLevel * 10 + routeSeq, routeLevel, routeSeq, positionX: 0, positionY: 0, rms,
})
const graph = (...seqs: CostRouteSeq[]): RouteGraph => ({ head: { headId: 1 } as RouteGraph["head"], seqs })

const ids = (g: RouteGraph) => g.seqs.map((s) => [s.uid, s.seqId, s.rms.map((r) => [r.uid, r.rmId, r.seqId])])

describe("mergeSavedIds", () => {
  const sent = graph(
    seq("a", 5, 1, 1, [rm("a1", 7, 5), rm("a2", 0, 5), rm("a3", 0, 5)]),
    seq("b", 0, 2, 1, [rm("b1", 0)]),
    seq("c", 0, 2, 2, [rm("c1", 0)]),
  )
  // Other order and fresh uids, as after a real save.
  const saved = graph(
    seq("z3", 32, 2, 2, [rm("y5", 24, 32)]),
    seq("z2", 31, 2, 1, [rm("y4", 23, 31)]),
    seq("z1", 5, 1, 1, [rm("y3", 22, 5), rm("y2", 21, 5), rm("y1", 7, 5)]),
  )

  it("writes the new ids onto the edited graph, also after a delete, a move and an add", () => {
    const working = graph(
      seq("a", 5, 1, 1, [rm("a1", 7, 5), rm("a3", 0, 5), rm("new", 0, 5)]), // a2 deleted
      seq("c", 0, 4, 1, [rm("c1", 0)]), // b deleted, c moved
      seq("d", 0, 2, 1), // added, reuses b's slot
    )
    expect(ids(mergeSavedIds(working, sent, saved))).toEqual([
      ["a", 5, [["a1", 7, 5], ["a3", 22, 5], ["new", 0, 5]]],
      ["c", 32, [["c1", 24, 32]]],
      ["d", 0, []],
    ])
  })

  it("leaves new inputs alone when the response has a different number of them", () => {
    const short = graph(seq("z1", 5, 1, 1, [rm("y1", 7, 5), rm("y2", 21, 5)]))
    expect(ids(mergeSavedIds(sent, sent, short))[0]).toEqual(["a", 5, [["a1", 7, 5], ["a2", 0, 5], ["a3", 0, 5]]])
  })
})
