// BFF route /api/v1/finance/erp-integration/batches/[batchId]/std-cost

import { NextRequest, NextResponse } from "next/server"
import { getErpIntegrationClient, createMetadataFromRequest } from "@/lib/grpc"
import { erpEnum, erpHandle, erpPagination, erpQ } from "@/lib/grpc/erp-bff"
import { erpStdSourceFromJSON, erpReconStatusFromJSON } from "@/types/generated/finance/v1/erp_integration"

const BACKTEST_CLASSES = ["MATCH", "DIFF", "ONLY_GOAPPS", "ONLY_LEGACY"]

interface RouteParams {
    params: Promise<{ batchId: string }>
}

export async function GET(request: NextRequest, { params }: RouteParams) {
    const search = erpQ(request, "search").trim()
    const backtestClass = erpQ(request, "backtestClass")
    if (search.length > 64 || (backtestClass && !BACKTEST_CLASSES.includes(backtestClass))) {
        return NextResponse.json(
            { base: { isSuccess: false, statusCode: "400", message: "Invalid search or backtestClass", validationErrors: [] } },
            { status: 400 }
        )
    }
    return erpHandle("list ERP std cost", async () => {
        const { batchId } = await params
        const metadata = createMetadataFromRequest(request)
        const client = getErpIntegrationClient()
        return client.listErpStdCost({ batchId: Number(batchId), source: erpEnum(erpStdSourceFromJSON, erpQ(request, "source"), "ERP_STD_SOURCE_"), reconStatus: erpEnum(erpReconStatusFromJSON, erpQ(request, "reconStatus"), "ERP_RECON_STATUS_"), basis: erpQ(request, "basis"), status: erpQ(request, "status"), search, backtestClass, pagination: erpPagination(request) }, metadata)
    })
}
