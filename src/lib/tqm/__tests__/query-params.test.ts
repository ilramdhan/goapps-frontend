import { describe, expect, it } from "vitest"
import { withCamelAliases } from "../query-params"

describe("withCamelAliases", () => {
  it("adds the camelCase key for each snake_case key buildQueryString sends", () => {
    const sp = withCamelAliases(new URLSearchParams("page=2&page_size=25&date_from=2026-12-18&sort_by=created_at&sort_order=desc&customer_code=C1&supplier_id=3"))
    expect(sp.get("pageSize")).toBe("25")
    expect(sp.get("dateFrom")).toBe("2026-12-18")
    expect(sp.get("sortBy")).toBe("created_at")
    expect(sp.get("sortOrder")).toBe("desc")
    expect(sp.get("customerCode")).toBe("C1")
    expect(sp.get("supplierId")).toBe("3")
    expect(sp.get("page")).toBe("2")
  })

  it("keeps an explicit camelCase key over its snake_case alias", () => {
    const sp = withCamelAliases(new URLSearchParams("pageSize=10&page_size=50&requestId=7"))
    expect(sp.get("pageSize")).toBe("10")
    expect(sp.get("requestId")).toBe("7")
  })

  it("does not change the values (sort_by values stay snake_case)", () => {
    expect(withCamelAliases(new URLSearchParams("sort_by=request_no")).get("sortBy")).toBe("request_no")
  })
})
