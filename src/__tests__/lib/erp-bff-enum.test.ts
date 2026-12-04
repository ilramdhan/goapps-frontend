import { describe, expect, it } from "vitest"

import { erpEnum } from "@/lib/grpc/erp-bff"
import { ErpCoverageStatus, erpCoverageStatusFromJSON } from "@/types/generated/finance/v1/erp_integration"

const P = "ERP_COVERAGE_STATUS_"

describe("erpEnum", () => {
  it("maps the short names the coverage tab sends", () => {
    expect(erpEnum(erpCoverageStatusFromJSON, "OK", P)).toBe(ErpCoverageStatus.ERP_COVERAGE_STATUS_OK)
    expect(erpEnum(erpCoverageStatusFromJSON, "NO_MAPPING", P)).toBe(ErpCoverageStatus.ERP_COVERAGE_STATUS_NO_MAPPING)
    expect(erpEnum(erpCoverageStatusFromJSON, "DUP_MAPPING", P)).toBe(ErpCoverageStatus.ERP_COVERAGE_STATUS_DUP_MAPPING)
  })

  it("keeps full names, numbers and empty", () => {
    expect(erpEnum(erpCoverageStatusFromJSON, "ERP_COVERAGE_STATUS_INVALID", P)).toBe(ErpCoverageStatus.ERP_COVERAGE_STATUS_INVALID)
    expect(erpEnum(erpCoverageStatusFromJSON, "2", P)).toBe(2)
    expect(erpEnum(erpCoverageStatusFromJSON, "", P)).toBe(0)
  })

  it("never sends UNRECOGNIZED (-1) to the server", () => {
    expect(erpEnum(erpCoverageStatusFromJSON, "BOGUS", P)).toBe(0)
    expect(erpEnum(erpCoverageStatusFromJSON, "BOGUS")).toBe(0)
  })
})
