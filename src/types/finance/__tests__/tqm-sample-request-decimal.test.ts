import { describe, expect, it } from "vitest"

import {
  adviceDecimalsValid, isDecimalString, isDecimalTyping, TqmSampleAdviceDetail, TqmSampleAdviceItem,
} from "@/types/finance/tqm-sample-request"

describe("decimal input", () => {
  it("accepts partial input while typing", () => {
    for (const v of ["", "1", "1.", "1.5", ".", ".5", "123456789012.123456"]) expect(isDecimalTyping(v)).toBe(true)
  })
  it("rejects junk while typing", () => {
    for (const v of ["a", "1.2.3", "-1", "1.1234567", "1234567890123"]) expect(isDecimalTyping(v)).toBe(false)
  })
  it("strict pattern rejects a trailing dot", () => {
    expect(isDecimalString("1.")).toBe(false)
    expect(isDecimalString("1.5")).toBe(true)
  })
  it("save-path check blocks a trailing dot in header or item fields, keeping strings", () => {
    const ok = TqmSampleAdviceDetail.fromPartial({ insuranceCost: "1.5", items: [TqmSampleAdviceItem.fromPartial({ qty: "2", price: "0.10" })] })
    expect(adviceDecimalsValid(ok)).toBe(true)
    expect(adviceDecimalsValid({ ...ok, domesticCost: "3." })).toBe(false)
    expect(adviceDecimalsValid({ ...ok, items: [{ ...ok.items[0], price: "1." }] })).toBe(false)
  })
})
