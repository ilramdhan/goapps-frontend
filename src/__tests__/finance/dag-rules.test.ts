import { expect, it } from "vitest"

import { wouldCreateCycle } from "@/components/finance/cost-route/dag-rules"
import type { CostRouteSeq, RouteGraph } from "@/types/finance/cost-route"

const seq = (uid: string, productSysId: number, routeLevel: number, inputs: number[] = []): CostRouteSeq => ({
  uid, seqId: 0, headId: 1, productSysId, routeLevel, routeSeq: 1, positionX: 0, positionY: 0,
  rms: inputs.map((p) => ({
    uid: `${uid}-${p}`, rmId: 0, seqId: 0, parentProductSysId: productSysId, rmType: "PRODUCT", rmProductSysId: p, routeRmRatio: 1,
  })),
})

it("follows every stage of a repeated product, and stops on a loop of unsaved stages", () => {
  // up needs 20; only the second stage of 20 needs down. 20 and 30 also feed each other.
  const down = seq("down", 10, 2)
  const up = seq("up", 40, 5, [20])
  const seqs = [down, seq("a", 20, 3, [30]), seq("b", 20, 4, [10]), seq("c", 30, 4, [20]), up]
  const graph = { head: {}, seqs } as RouteGraph
  expect(wouldCreateCycle(graph, up, down)).toBe(true)
  expect(wouldCreateCycle(graph, up, seq("other", 99, 1))).toBe(false)
})
