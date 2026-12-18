import { describe, expect, it } from "vitest"

import { mlrMatchDetail } from "@/components/ppc/mlr-match"
import { ListMlrEntriesResponseParser, MLR_REASON_LABELS } from "@/types/ppc/mlr-match"

describe("mlrMatchDetail", () => {
  it("names the rule for a MATCHED entry", () => {
    expect(mlrMatchDetail({ matchStatus: "MATCHED", matchRule: "R2", matchReason: "" })).toBe("Rule R2")
  })

  it("explains an UNMATCHED entry by its reason", () => {
    expect(mlrMatchDetail({ matchStatus: "UNMATCHED", matchRule: "", matchReason: "NO_DEMAND" })).toBe(
      MLR_REASON_LABELS.NO_DEMAND
    )
  })

  it("falls back to the raw reason code when it is unknown", () => {
    expect(mlrMatchDetail({ matchStatus: "UNMATCHED", matchRule: "", matchReason: "NEW_REASON" })).toBe("NEW_REASON")
  })

  it("has no detail for an entry the matcher has not evaluated", () => {
    expect(mlrMatchDetail({ matchStatus: "", matchRule: "", matchReason: "" })).toBe("")
  })
})

describe("ListMlrEntriesResponseParser", () => {
  it("parses entries, summary and an absent plan item", () => {
    const res = ListMlrEntriesResponseParser.fromJSON({
      base: { isSuccess: true, statusCode: "200", message: "ok" },
      data: [{ sysId: "A1", matchStatus: "AMBIGUOUS", mlrStatus: "5" }],
      summary: { matched: "3", ambiguous: "1" },
    })
    expect(res.data[0].sysId).toBe("A1")
    expect(res.data[0].planItemId).toBeUndefined()
    expect(res.summary?.matched).toBe(3)
    expect(res.summary?.ambiguous).toBe(1)
  })
})
