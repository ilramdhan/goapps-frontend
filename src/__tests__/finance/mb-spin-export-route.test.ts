// MB spin export BFF: a static /mb-spins/export route (not [id]=export → GetMBSpin), built from ListMBSpins pages.
import { describe, it, expect, vi } from "vitest"
import { NextRequest } from "next/server"
import ExcelJS from "exceljs"

const listMBSpins = vi.fn()

vi.mock("@/lib/grpc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/grpc")>()
  return { ...actual, createMetadataFromRequest: () => ({}), getMBSpinClient: () => ({ listMBSpins }) }
})

import { GET } from "@/app/api/v1/finance/mb-spins/export/route"

const OK = { isSuccess: true, statusCode: "200", message: "OK", validationErrors: [] }
const spin = (n: number) => ({ mbsMgtName: `SPIN-${n}`, mbsMbCosting: "MB1", mbsIsActive: true, mbsDenier: 75 })

describe("GET /api/v1/finance/mb-spins/export", () => {
  it("pages through ListMBSpins, forwards filters, returns a base64 xlsx", async () => {
    listMBSpins
      .mockResolvedValueOnce({ base: OK, data: [spin(1), spin(2)], pagination: { totalPages: 2 } })
      .mockResolvedValueOnce({ base: OK, data: [spin(3)], pagination: { totalPages: 2 } })

    const res = await GET(new NextRequest("http://localhost/api/v1/finance/mb-spins/export?activeFilter=1"))
    const body = await res.json()

    expect(body.base.isSuccess).toBe(true)
    expect(listMBSpins).toHaveBeenCalledTimes(2)
    expect(listMBSpins.mock.calls[0][0]).toMatchObject({ page: 1, pageSize: 100, activeFilter: 1, mbhId: "" })

    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(Buffer.from(body.fileContent, "base64") as never)
    const ws = wb.getWorksheet("MB Spins")!
    expect(ws.rowCount).toBe(4) // header + 3
    expect(ws.getRow(4).getCell(3).value).toBe("SPIN-3")
  })
})
