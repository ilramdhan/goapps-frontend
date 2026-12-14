// Finance Customer routes - Sync from Oracle
//
// POST /api/v1/finance/customers/sync - triggers SyncCustomers (Oracle mst_customer upsert).
// MANUAL rows are never overwritten by the backend.

import { NextRequest, NextResponse } from "next/server"
import { getCustomerClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

export async function POST(request: NextRequest) {
    try {
        const metadata = createMetadataFromRequest(request)
        const client = getCustomerClient()
        const response = await client.syncCustomers({}, metadata)

        return NextResponse.json({
            base: response.base,
            totalRows: response.totalRows,
            inserted: response.inserted,
            updated: response.updated,
            skipped: response.skipped,
            durationMs: response.durationMs,
        })
    } catch (error) {
        if (isGrpcError(error)) return handleGrpcError(error)
        console.error("Error syncing customers:", error)
        return NextResponse.json(
            {
                base: {
                    isSuccess: false,
                    statusCode: "500",
                    message: "Failed to sync customers",
                    validationErrors: [],
                },
            },
            { status: 500 }
        )
    }
}
