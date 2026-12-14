// GET /api/v1/finance/mb-spins/export - Export MB Spins to Excel
//
// Without this static route, "/mb-spins/export" fell into mb-spins/[id] (id="export")
// → GetMBSpin UUID validation → "Validation failed" toast. The backend ExportMBSpins
// RPC is still Unimplemented, so the workbook is built here from ListMBSpins pages.
// ponytail: pages ListMBSpins at 100/page (proto max), capped at MAX_PAGES; move to a
// backend ExportMBSpins (excelize, like ExportMBHeads) if spins ever exceed ~20k rows.

import ExcelJS from "exceljs"
import { NextRequest, NextResponse } from "next/server"
import { getMBSpinClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"
import type { MBSpin } from "@/types/generated/finance/v1/yarn_master"
import { ldrFinal } from "@/types/finance/mb-spin"

const PAGE_SIZE = 100
const MAX_PAGES = 200

const COLUMNS: { header: string; width: number; value: (s: MBSpin) => unknown }[] = [
    { header: "MB Costing", width: 20, value: (s) => s.mbsMbCosting },
    { header: "Mgt Name", width: 30, value: (s) => s.mbsMgtName },
    { header: "Orion Item Code", width: 20, value: (s) => s.mbsOrionItemCode },
    { header: "Shade Code", width: 15, value: (s) => s.mbsShadeCode },
    { header: "Shade Name", width: 20, value: (s) => s.mbsShadeName },
    { header: "Cross Section", width: 15, value: (s) => s.mbsCrossSection },
    { header: "Denier", width: 10, value: (s) => s.mbsDenier },
    { header: "Filament", width: 10, value: (s) => s.mbsFilament },
    { header: "LDR Rencana", width: 12, value: (s) => s.mbsLdrPrsn },
    { header: "LDR Calculated", width: 14, value: (s) => s.mbsLdrCalculatedPct },
    { header: "LDR Adjustment", width: 14, value: (s) => s.mbsLdrAdjustmentPct },
    { header: "Run LDR %", width: 12, value: (s) => s.mbsRunLdrPct },
    { header: "LDR Final", width: 12, value: (s) => ldrFinal(s) },
    { header: "LDR Type", width: 12, value: (s) => s.mbsLdrType },
    { header: "VS Number", width: 15, value: (s) => s.mbsVsNumber },
    { header: "FG Product Code", width: 20, value: (s) => s.fgProductCode },
    { header: "FG Product Name", width: 30, value: (s) => s.fgProductName },
    { header: "Superseded By", width: 20, value: (s) => s.supersededBySpinCode },
    { header: "Active", width: 10, value: (s) => s.mbsIsActive },
    { header: "Created At", width: 22, value: (s) => s.audit?.createdAt },
    { header: "Created By", width: 20, value: (s) => s.audit?.createdBy },
]

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const metadata = createMetadataFromRequest(request)
        const client = getMBSpinClient()
        const get = (camel: string, snake: string) => searchParams.get(camel) || searchParams.get(snake) || ""
        const flag = get("includeSuperseded", "include_superseded")

        const spins: MBSpin[] = []
        for (let page = 1; page <= MAX_PAGES; page++) {
            const res = await client.listMBSpins(
                {
                    page,
                    pageSize: PAGE_SIZE,
                    search: get("search", "search"),
                    mbhId: get("mbhId", "mbh_id"),
                    activeFilter: Number(get("activeFilter", "active_filter")) || 0,
                    sortBy: "",
                    sortOrder: "",
                    fgProductId: Number(get("fgProductId", "fg_product_id")) || 0,
                    fgSearch: get("fgSearch", "fg_search"),
                    includeSuperseded: flag === "true" || flag === "1",
                    shadeCode: get("shadeCode", "shade_code").slice(0, 50),
                },
                metadata
            )
            if (!res.base?.isSuccess) return NextResponse.json({ base: res.base }, { status: 400 })
            spins.push(...res.data)
            if (page >= (res.pagination?.totalPages ?? 0)) break
        }

        const wb = new ExcelJS.Workbook()
        const ws = wb.addWorksheet("MB Spins")
        ws.columns = [{ header: "No", width: 5 }, ...COLUMNS.map(({ header, width }) => ({ header, width }))]
        spins.forEach((s, i) => ws.addRow([i + 1, ...COLUMNS.map((c) => c.value(s) ?? "")]))
        ws.getRow(1).font = { bold: true }

        const buffer = Buffer.from(await wb.xlsx.writeBuffer())
        return NextResponse.json({
            base: { isSuccess: true, statusCode: "200", message: "MB Spins exported successfully", validationErrors: [] },
            // base64: the client parser (bytesFromBase64) expects a base64 string.
            fileContent: buffer.toString("base64"),
            fileName: "mb_spin_export.xlsx",
        })
    } catch (error) {
        if (isGrpcError(error)) return handleGrpcError(error)
        console.error("Error exporting MB Spins:", error)
        return NextResponse.json(
            {
                base: {
                    isSuccess: false,
                    statusCode: "500",
                    message: "Failed to export MB spins",
                    validationErrors: [],
                },
            },
            { status: 500 }
        )
    }
}
