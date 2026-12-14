import { describe, expect, it } from "vitest"
import {
  normalizeTqmSampleLookup,
  normalizeTqmSampleColor,
  toCreateColorPayload,
} from "../tqm-sample-master"

describe("normalizeTqmSampleLookup", () => {
  it("maps snake_case and camelCase to the same object", () => {
    const snake = normalizeTqmSampleLookup({
      lookup_id: "5", category: "CURRENCY", code: "JPY", name: "Yen", sort_order: 1, decimal_places: 2, is_active: true,
    })
    const camel = normalizeTqmSampleLookup({
      lookupId: "5", category: "CURRENCY", code: "JPY", name: "Yen", sortOrder: 1, decimalPlaces: 2, isActive: true,
    })
    expect(snake).toEqual(camel)
    expect(snake).toMatchObject({ lookupId: 5, decimalPlaces: 2, isActive: true })
  })

  it("defaults missing fields", () => {
    expect(normalizeTqmSampleLookup({})).toMatchObject({ lookupId: 0, decimalPlaces: 0, isActive: false, code: "" })
  })
})

describe("normalizeTqmSampleColor", () => {
  it("keeps colorCode as a string", () => {
    expect(normalizeTqmSampleColor({ color_id: "1", base_color_id: "2", color_code: "1001" }).colorCode).toBe("1001")
  })
})

describe("toCreateColorPayload", () => {
  it("never sends color_code, even if the form carries one", () => {
    const payload = toCreateColorPayload({ baseColorId: 3, name: "Red", colorCode: "3001" } as never)
    expect(payload).toEqual({ baseColorId: 3, name: "Red" })
    expect(Object.keys(payload)).not.toContain("colorCode")
    expect(Object.keys(payload)).not.toContain("color_code")
  })
})
