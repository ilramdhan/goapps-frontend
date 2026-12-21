// KYP master (K006): form validation helpers and the BFF routes.
// Load-bearing: codes are immutable (never sent on update), delete is a soft delete,
// and template/fields are replaced only when the replace_* flag is sent.
import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

import {
  KYP_MATERIAL_FIELDS,
  paramRowsToTemplate,
  sameParamRows,
  sameStringSet,
  validateKypMasterForm,
  validateKypParamRows,
} from "@/types/finance/kyp-master"

const listKypProcessTypes = vi.fn()
const createKypProcessType = vi.fn()
const updateKypProcessType = vi.fn()
const deleteKypProcessType = vi.fn()
const listKypClassifications = vi.fn()
const deleteKypMaterialType = vi.fn()

vi.mock("@/lib/grpc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/grpc")>()
  return {
    ...actual,
    createMetadataFromRequest: () => ({ metadata: true }),
    getKypMasterClient: () => ({
      listKypProcessTypes,
      createKypProcessType,
      updateKypProcessType,
      deleteKypProcessType,
      listKypClassifications,
      deleteKypMaterialType,
    }),
  }
})

import { GET as listPT, POST as createPT } from "@/app/api/v1/finance/kyp-process-types/route"
import { PUT as updatePT, DELETE as deletePT } from "@/app/api/v1/finance/kyp-process-types/[id]/route"
import { GET as listCL } from "@/app/api/v1/finance/kyp-classifications/route"
import { DELETE as deleteMT } from "@/app/api/v1/finance/kyp-material-types/[id]/route"

const form = { code: "PLY", name: "Ply", sortOrder: "0", isActive: true }

describe("validateKypMasterForm", () => {
  it("accepts a valid create form, including spaces and hyphens in the code", () => {
    expect(validateKypMasterForm(form, true)).toBeNull()
    expect(validateKypMasterForm({ ...form, code: "SUPERBA HEATSET" }, true)).toBeNull()
    expect(validateKypMasterForm({ ...form, code: "WASHING-SOFTENING_2" }, true)).toBeNull()
  })

  it("rejects codes that break the backend pattern or length", () => {
    for (const code of ["", "ply", "1PLY", "_PLY", "PLY!", "A".repeat(31)]) {
      expect(validateKypMasterForm({ ...form, code }, true), code).not.toBeNull()
    }
  })

  it("does not re-check the immutable code on edit", () => {
    expect(validateKypMasterForm({ ...form, code: "legacy code" }, false)).toBeNull()
  })

  it("requires a name within 100 characters and a whole display order 0..10000", () => {
    expect(validateKypMasterForm({ ...form, name: "  " }, false)).not.toBeNull()
    expect(validateKypMasterForm({ ...form, name: "x".repeat(101) }, false)).not.toBeNull()
    for (const sortOrder of ["", "-1", "10001", "1.5", "abc"]) {
      expect(validateKypMasterForm({ ...form, sortOrder }, false), sortOrder).not.toBeNull()
    }
    expect(validateKypMasterForm({ ...form, sortOrder: "10000" }, false)).toBeNull()
  })
})

describe("parameter template helpers", () => {
  it("validates label, unit and row count", () => {
    expect(validateKypParamRows([{ label: "PRIMARY TEMP", unit: "C" }, { label: "SPEED", unit: "" }])).toBeNull()
    expect(validateKypParamRows([{ label: " ", unit: "" }])).toMatch(/label is required/)
    expect(validateKypParamRows([{ label: "x", unit: "u".repeat(31) }])).toMatch(/unit/)
    expect(validateKypParamRows(Array.from({ length: 51 }, () => ({ label: "x", unit: "" })))).toMatch(/At most 50/)
  })

  it("derives sortOrder from the row position and trims", () => {
    expect(paramRowsToTemplate([{ label: " A ", unit: " C " }, { label: "B", unit: "" }])).toEqual([
      { label: "A", unit: "C", sortOrder: 0 },
      { label: "B", unit: "", sortOrder: 1 },
    ])
  })

  it("detects an unchanged template, including reorder as a change", () => {
    const a = [{ label: "A", unit: "C" }, { label: "B", unit: "" }]
    expect(sameParamRows(a, [{ label: "A ", unit: "C" }, { label: "B", unit: "" }])).toBe(true)
    expect(sameParamRows(a, [a[1], a[0]])).toBe(false)
    expect(sameParamRows(a, a.slice(0, 1))).toBe(false)
  })

  it("compares relevant fields as a set", () => {
    expect(sameStringSet(["DENIER", "LUSTER"], ["LUSTER", "DENIER"])).toBe(true)
    expect(sameStringSet(["DENIER"], ["DENIER", "LUSTER"])).toBe(false)
  })

  it("offers exactly the 8 backend attribute fields", () => {
    expect(KYP_MATERIAL_FIELDS.map((f) => f.value)).toEqual([
      "SUITABLE_LINE", "DENIER", "FILAMENT", "LUSTER", "CROSS_SECTION", "SHADE_NAME", "TRIAL_CODE", "ITEM_CODE",
    ])
  })
})

describe("KYP master BFF routes", () => {
  const base = "http://localhost:3000/api/v1/finance/kyp-process-types"
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) })

  beforeEach(() => vi.clearAllMocks())

  it("lists with defaults and snake_case aliases", async () => {
    listKypProcessTypes.mockResolvedValue({ base: { isSuccess: true }, data: [], pagination: { totalItems: 0 } })
    await listPT(new NextRequest(`${base}?page=2&page_size=25&search=ply&active_filter=1&sort_by=code&sort_order=desc`))
    expect(listKypProcessTypes).toHaveBeenCalledWith(
      { page: 2, pageSize: 25, search: "ply", activeFilter: 1, sortBy: "code", sortOrder: "desc" },
      { metadata: true }
    )
    listKypClassifications.mockResolvedValue({ base: { isSuccess: true }, data: [], pagination: {} })
    await listCL(new NextRequest(`http://localhost:3000/api/v1/finance/kyp-classifications`))
    expect(listKypClassifications).toHaveBeenCalledWith(
      { page: 1, pageSize: 10, search: "", activeFilter: 0, sortBy: "", sortOrder: "" },
      { metadata: true }
    )
  })

  it("forwards the create body as is", async () => {
    createKypProcessType.mockResolvedValue({ base: { isSuccess: true }, data: { processTypeId: 1 } })
    const body = { code: "PLY", name: "Ply", sortOrder: 0, params: [{ label: "A", unit: "C", sortOrder: 0 }] }
    const res = await createPT(new NextRequest(base, { method: "POST", body: JSON.stringify(body) }))
    expect(createKypProcessType).toHaveBeenCalledWith(body, { metadata: true })
    expect((await res.json()).data.processTypeId).toBe(1)
  })

  it("update takes the numeric id from the path and keeps the replace flag", async () => {
    updateKypProcessType.mockResolvedValue({ base: { isSuccess: true }, data: {} })
    await updatePT(
      new NextRequest(`${base}/7`, { method: "PUT", body: JSON.stringify({ name: "X", replaceParams: false, params: [], processTypeId: 99 }) }),
      ctx("7")
    )
    expect(updateKypProcessType).toHaveBeenCalledWith(
      { name: "X", replaceParams: false, params: [], processTypeId: 7 },
      { metadata: true }
    )
  })

  it("delete calls the delete RPC (soft delete) with the numeric id", async () => {
    deleteKypProcessType.mockResolvedValue({ base: { isSuccess: true } })
    deleteKypMaterialType.mockResolvedValue({ base: { isSuccess: true } })
    await deletePT(new NextRequest(`${base}/3`, { method: "DELETE" }), ctx("3"))
    expect(deleteKypProcessType).toHaveBeenCalledWith({ processTypeId: 3 }, { metadata: true })
    await deleteMT(new NextRequest(`http://localhost:3000/api/v1/finance/kyp-material-types/4`, { method: "DELETE" }), ctx("4"))
    expect(deleteKypMaterialType).toHaveBeenCalledWith({ materialTypeId: 4 }, { metadata: true })
  })

  it("returns a 500 envelope on unexpected errors", async () => {
    listKypProcessTypes.mockRejectedValue(new Error("boom"))
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await listPT(new NextRequest(base))
    expect(res.status).toBe(500)
    expect((await res.json()).base.isSuccess).toBe(false)
    spy.mockRestore()
  })
})
