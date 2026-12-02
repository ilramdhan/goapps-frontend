import { describe, it, expect } from "vitest"
import { ldrFinal } from "@/types/finance/mb-spin"

describe("ldrFinal", () => {
  it("run LDR wins", () => expect(ldrFinal({ mbsRunLdrPct: 7, mbsLdrCalculatedPct: 3, mbsLdrAdjustmentPct: 1 })).toBe(7))
  it("calc + adj", () => expect(ldrFinal({ mbsLdrCalculatedPct: 3.5, mbsLdrAdjustmentPct: 0.5 })).toBe(4))
  it("calc only", () => expect(ldrFinal({ mbsRunLdrPct: null, mbsLdrCalculatedPct: 3 })).toBe(3))
  it("nothing", () => expect(ldrFinal({ mbsLdrAdjustmentPct: 2 })).toBeNull())
})
