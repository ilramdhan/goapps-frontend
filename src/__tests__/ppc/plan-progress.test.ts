import { describe, expect, it } from "vitest"

import {
  GetPlanItemProgressResponseParser,
  GetUnallocatedActualsResponseParser,
  monthRange,
  progressPercent,
  progressQtyLabel,
  UNALLOCATED_REASON_LABELS,
} from "@/types/ppc/plan-progress"

describe("progressPercent", () => {
  it("is the rounded share of target produced", () => {
    expect(progressPercent("1250", "5000")).toBe(25)
  })

  it("clamps an overrun at 100", () => {
    expect(progressPercent("6000", "5000")).toBe(100)
  })

  it("is 0 for no actual, a zero target or a bad number", () => {
    expect(progressPercent("0", "5000")).toBe(0)
    expect(progressPercent("10", "0")).toBe(0)
    expect(progressPercent("x", "5000")).toBe(0)
  })
})

describe("progressQtyLabel", () => {
  it("formats the pair in kg", () => {
    expect(progressQtyLabel("1200", "5000")).toBe("1,200 / 5,000 kg")
  })
})

describe("monthRange", () => {
  it("returns the first and last day, leap year included", () => {
    expect(monthRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" })
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" })
  })

  it("rejects a malformed month", () => {
    expect(monthRange("")).toBeNull()
    expect(monthRange("2026-13")).toBeNull()
  })
})

describe("progress parsers", () => {
  it("parses plan item progress with a running MLR", () => {
    const res = GetPlanItemProgressResponseParser.fromJSON({
      base: { isSuccess: true, statusCode: "200", message: "ok" },
      data: [
        { planItemId: "7", qtyTarget: "5000", qtyActual: "1200", qtyRemaining: "3800", status: "PARTIAL", runningMachineNo: "TXT-01", runningLotNo: "L1" },
      ],
    })
    expect(Number(res.data[0].planItemId)).toBe(7)
    expect(res.data[0].status).toBe("PARTIAL")
    expect(res.data[0].runningMachineNo).toBe("TXT-01")
  })

  it("parses unallocated actuals per reason", () => {
    const res = GetUnallocatedActualsResponseParser.fromJSON({
      data: [{ reason: "NO_MLR", rows: "3", qtyBobbin: "42.5" }],
    })
    expect(res.data[0].reason).toBe("NO_MLR")
    expect(Number(res.data[0].rows)).toBe(3)
    expect(res.data[0].qtyBobbin).toBe("42.5")
  })
})

describe("UNALLOCATED_REASON_LABELS", () => {
  it("labels every allocation reason the backend can return", () => {
    for (const r of ["NO_MLR", "MLR_UNMATCHED", "MLR_AMBIGUOUS", "MLR_PENDING", "NO_POSITION_MAP"]) {
      expect(UNALLOCATED_REASON_LABELS[r]).toBeTruthy()
    }
  })
})
