import { describe, expect, it } from "vitest"

import { adviceItemLabel, canSubmitSelection, colorVariantLabel, selectedIds, toggleItem } from "../ship-selection"

describe("ship selection", () => {
  const candidates = [11, 12, 13]

  it("defaults to all candidates selected", () => {
    expect(selectedIds(candidates, [])).toEqual([11, 12, 13])
    expect(canSubmitSelection(candidates, [])).toBe(true)
  })

  it("unchecking removes the id from the payload, re-checking restores it", () => {
    let unchecked = toggleItem([], 12, false)
    expect(selectedIds(candidates, unchecked)).toEqual([11, 13])
    unchecked = toggleItem(unchecked, 12, false) // idempotent
    expect(unchecked).toEqual([12])
    unchecked = toggleItem(unchecked, 12, true)
    expect(selectedIds(candidates, unchecked)).toEqual([11, 12, 13])
  })

  it("zero selected blocks submit; no candidates also blocks", () => {
    const all = candidates.reduce((u, id) => toggleItem(u, id, false), [] as number[])
    expect(selectedIds(candidates, all)).toEqual([])
    expect(canSubmitSelection(candidates, all)).toBe(false)
    expect(canSubmitSelection([], [])).toBe(false)
  })

  it("labels are recognizable", () => {
    expect(colorVariantLabel({ devNo: "D1", devName: "Red", shadeCode: "SH01", shadeName: "Cherry" })).toBe("D1 - Red (SH01 Cherry)")
    expect(colorVariantLabel({ devNo: "D2", devName: "", shadeCode: "", shadeName: "" })).toBe("D2")
    expect(adviceItemLabel({ productName: "POY", denier: "150", filament: "48", qty: "10", qtyUom: "KG" }, 7)).toBe("POY - 150/48 - 10 KG")
    expect(adviceItemLabel({ productName: "", denier: "", filament: "", qty: "", qtyUom: "" }, 7)).toBe("Item #7")
  })
})
