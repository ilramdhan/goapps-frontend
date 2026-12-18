import { describe, expect, it } from "vitest"

import {
  isInternalTrial, isTrialCompletable, normalizeTrial, resultCode, trialStatusCode, validateLabVariants,
} from "@/types/finance/tqm-sample-lab"
import {
  isPositiveDecimal, normalizeShipment, shipmentNoOf, shipmentStatusCode, validateAttachmentFile, validateDespatch, type DespatchForm,
} from "@/types/finance/tqm-sample-shipment"

describe("shipmentNoOf", () => {
  it("COLOR uses its own TQM shipment number", () => {
    expect(shipmentNoOf({ shipmentNo: "TQM/004/XII/2026", requestNo: "MGT-PD-004/2026" })).toBe("TQM/004/XII/2026")
  })
  it("SAMPLE has no shipment number and uses the SMA number of its request (guide §3)", () => {
    expect(shipmentNoOf({ shipmentNo: "", requestNo: "SMA-003/2026" })).toBe("SMA-003/2026")
  })
  it("is empty when neither number exists", () => expect(shipmentNoOf({ shipmentNo: "", requestNo: "" })).toBe(""))
})

describe("lab normalizer", () => {
  it("keeps poyKg as an exact string and maps codes", () => {
    const t = normalizeTrial({
      trialId: "7", status: "TQM_SAMPLE_LAB_TRIAL_STATUS_ACCEPTED", poyKg: "0.000001",
      supplier: { supplierId: 3, isInternal: true, isActive: false },
      variants: [{ variantId: 1, devNo: "D1", result: "TQM_SAMPLE_LAB_RESULT_OK" }],
    })
    expect(t.poyKg).toBe("0.000001")
    expect(trialStatusCode(t.status)).toBe("ACCEPTED")
    expect(resultCode(t.variants[0].result)).toBe("OK")
    expect(isInternalTrial(t)).toBe(true)
  })
  it("an UNSPECIFIED result is no result; a trial with one is not completable", () => {
    const t = normalizeTrial({ variants: [{ result: "TQM_SAMPLE_LAB_RESULT_OK" }, { result: "TQM_SAMPLE_LAB_RESULT_UNSPECIFIED" }] })
    expect(resultCode(t.variants[1].result)).toBe("")
    expect(isTrialCompletable(t)).toBe(false)
    expect(isTrialCompletable(normalizeTrial({ variants: [{ result: "TQM_SAMPLE_LAB_RESULT_NOT_OK" }] }))).toBe(true)
    expect(isTrialCompletable(normalizeTrial({}))).toBe(false)
  })
  it("missing supplier is not internal", () => {
    expect(isInternalTrial(normalizeTrial({}))).toBe(false)
  })
})

describe("validateLabVariants", () => {
  const v = (devNo: string, result = "OK") => ({ devNo, result })
  it("requires dev_no, unique", () => {
    expect(validateLabVariants([v("")])).toMatch(/Dev No/)
    expect(validateLabVariants([v("A"), v(" A ")])).toMatch(/dobel/)
    expect(validateLabVariants([v("A"), v("B")])).toBeNull()
  })
})

describe("shipment normalizer", () => {
  it("keeps weight and rate exact strings", () => {
    const s = normalizeShipment({
      shipmentId: "9", status: "TQM_SAMPLE_SHIPMENT_STATUS_READY", grossWeightKg: "0.000001", ratePerKg: "1234567.123456",
      items: [{ itemId: 1, variantId: 2 }],
    })
    expect(s.grossWeightKg).toBe("0.000001")
    expect(s.ratePerKg).toBe("1234567.123456")
    expect(shipmentStatusCode(s.status)).toBe("READY")
  })
})

describe("despatch validation", () => {
  const ok: DespatchForm = {
    courier: "JNE", currencyCode: "IDR", grossWeightKg: "0.000001", ratePerKg: "0",
    packageCount: "2", despatchDate: "2026-12-16", shipAddress: "Jl. A", dimensions: "",
  }
  it("accepts a valid form (tiny weight, zero rate)", () => expect(validateDespatch(ok)).toEqual({}))
  it("rejects zero weight, negative rate, 13-digit weight, bad count, bad date, missing courier", () => {
    expect(validateDespatch({ ...ok, grossWeightKg: "0" }).grossWeightKg).toBeTruthy()
    expect(validateDespatch({ ...ok, grossWeightKg: "0.000000" }).grossWeightKg).toBeTruthy()
    expect(validateDespatch({ ...ok, grossWeightKg: "1234567890123" }).grossWeightKg).toBeTruthy()
    expect(validateDespatch({ ...ok, ratePerKg: "-1" }).ratePerKg).toBeTruthy()
    expect(validateDespatch({ ...ok, packageCount: "0" }).packageCount).toBeTruthy()
    expect(validateDespatch({ ...ok, packageCount: "1.5" }).packageCount).toBeTruthy()
    expect(validateDespatch({ ...ok, despatchDate: "2026-02-30" }).despatchDate).toBeTruthy()
    expect(validateDespatch({ ...ok, courier: "" }).courier).toBeTruthy()
  })
  it("SAMPLE: address optional (backend falls back to the advice address)", () => {
    expect(validateDespatch({ ...ok, shipAddress: "" })).toEqual({})
    expect(validateDespatch({ ...ok, shipAddress: " " }, false)).toEqual({})
  })
  it("COLOR: address required, blank rejected", () => {
    expect(validateDespatch({ ...ok, shipAddress: "" }, true).shipAddress).toBeTruthy()
    expect(validateDespatch({ ...ok, shipAddress: "  " }, true).shipAddress).toBeTruthy()
    expect(validateDespatch(ok, true)).toEqual({})
  })
  it("isPositiveDecimal works on strings only", () => {
    expect(isPositiveDecimal("0.000001")).toBe(true)
    expect(isPositiveDecimal("0")).toBe(false)
    expect(isPositiveDecimal("")).toBe(false)
  })
})

describe("attachment file validation", () => {
  const f = (type: string, size: number) => ({ type, size })
  it("accepts image/pdf up to 10 MB", () => {
    expect(validateAttachmentFile(f("image/png", 1))).toBeNull()
    expect(validateAttachmentFile(f("application/pdf", 10 * 1024 * 1024))).toBeNull()
  })
  it("rejects other types, empty and oversize", () => {
    expect(validateAttachmentFile(f("text/plain", 1))).toBeTruthy()
    expect(validateAttachmentFile(f("image/svg+xml", 1))).toBeTruthy()
    expect(validateAttachmentFile(f("image/heic", 1))).toBeTruthy()
    for (const t of ["image/jpeg", "image/png", "image/gif", "image/webp"]) expect(validateAttachmentFile(f(t, 1))).toBeNull()
    expect(validateAttachmentFile(f("image/png", 0))).toBeTruthy()
    expect(validateAttachmentFile(f("application/pdf", 10 * 1024 * 1024 + 1))).toBeTruthy()
  })
})
