// The BFF's gRPC request serializer: an unset string must never reach the wire
// as the literal "undefined" (BinaryWriter.string does String(value)).
import { describe, it, expect, vi } from "vitest"

const captured: { def?: Record<string, { requestSerialize: (v: unknown) => Buffer }> } = {}
vi.mock("@grpc/grpc-js", () => ({
  makeClientConstructor: (def: typeof captured.def) => {
    captured.def = def
    return class {}
  },
}))

import { createServiceClient } from "@/lib/grpc/service-client"
import { spliceGraph } from "@/components/finance/cost-route/route-splice"
import { normalizeGraphForSave } from "@/lib/finance/route-graph-save"
import { normalizeRouteGraph } from "@/types/finance/cost-route"
import { CostRouteServiceDefinition, SaveRouteGraphRequest } from "@/types/generated/finance/v1/cost_route"
import { UOMServiceDefinition, UpdateUOMRequest } from "@/types/generated/finance/v1/uom"

createServiceClient(CostRouteServiceDefinition, "unused", {} as never)
const routeDef = captured.def!
createServiceClient(UOMServiceDefinition, "unused", {} as never)
const uomDef = captured.def!

function wire(value: unknown): SaveRouteGraphRequest {
  return SaveRouteGraphRequest.decode(new Uint8Array(routeDef.saveRouteGraph.requestSerialize(value)))
}

describe("gRPC request serialization", () => {
  it("encodes undefined strings as empty and keeps explicit values", () => {
    const out = wire({
      headId: 7,
      graph: {
        head: { headId: 7, notes: undefined, productCode: "ACY" },
        seqs: [{ seqId: 1, rms: [{ rmType: "PRODUCT", rmProductSysId: 5, rmItemCode: undefined, routeRmRatio: 0.5 }] }],
      },
    })
    expect(out.headId).toBe(7)
    expect(out.graph!.head!.notes).toBe("")
    expect(out.graph!.head!.productCode).toBe("ACY")
    const rm = out.graph!.seqs[0].rms[0]
    expect([rm.rmItemCode, rm.rmGroupCode, rm.rmType, rm.rmProductSysId, rm.routeRmRatio]).toEqual(["", "", "PRODUCT", 5, 0.5])
  })

  it("keeps optional fields unset unless given, including explicit empty/false", () => {
    const send = (value: unknown) => UpdateUOMRequest.decode(new Uint8Array(uomDef.updateUOM.requestSerialize(value)))
    const unset = send({ uomId: "u1", uomName: undefined })
    expect([unset.uomName, unset.isActive]).toEqual([undefined, undefined])
    const set = send({ uomId: "u1", uomName: "", isActive: false })
    expect([set.uomName, set.isActive]).toEqual(["", false])
  })

  it("sends an attached route's PRODUCT input without item/group codes", () => {
    const source = normalizeRouteGraph({
      head: { headId: 9, productSysId: 300 },
      seqs: [{ seqId: 1, productSysId: 300, routeLevel: 1, routeSeq: 1, rms: [{ rmType: "GROUP", rmGroupCode: "CHIP" }] }],
    })
    const target = normalizeRouteGraph({
      head: { headId: 7, productSysId: 100 },
      seqs: [{ seqId: 10, productSysId: 100, routeLevel: 1, routeSeq: 1, rms: [] }],
    })
    const fg = target.seqs[0]
    const { clonedSeqs, bridgeRm } = spliceGraph({ sourceGraph: source, targetSeq: fg, existingSeqs: target.seqs })
    const graph = { head: target.head, seqs: [{ ...fg, rms: [{ ...bridgeRm, uid: "x" }] }, ...clonedSeqs] }
    // Same path as the BFF: JSON body -> normalizeGraphForSave -> serializer.
    const out = wire({ headId: 7, graph: normalizeGraphForSave(JSON.parse(JSON.stringify(graph))) })
    const [bridge] = out.graph!.seqs[0].rms
    expect([bridge.rmType, bridge.rmProductSysId, bridge.rmItemCode, bridge.rmGroupCode]).toEqual(["PRODUCT", 300, "", ""])
    expect(out.graph!.seqs[1].rms[0].rmGroupCode).toBe("CHIP")
  })
})
