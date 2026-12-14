// Finance Customer routes - Get, Update, Deactivate by ID
//
// customerId is an int64 in proto (numeric primary key customer_id), so it must
// be converted with Number() before calling the gRPC client — unlike UUID-keyed
// entities (e.g. Machine) whose id is passed through as-is.

import { NextRequest, NextResponse } from "next/server"
import { getCustomerClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

type RouteContext = { params: Promise<{ customerId: string }> }

// GET /api/v1/finance/customers/[customerId]
export async function GET(request: NextRequest, context: RouteContext) {
    try {
        const { customerId } = await context.params
        const metadata = createMetadataFromRequest(request)
        const client = getCustomerClient()
        const response = await client.getCustomer({ customerId: Number(customerId) }, metadata)

        return NextResponse.json({
            base: response.base,
            data: response.data,
        })
    } catch (error) {
        if (isGrpcError(error)) return handleGrpcError(error)
        console.error("Error fetching customer:", error)
        return NextResponse.json(
            {
                base: {
                    isSuccess: false,
                    statusCode: "500",
                    message: "Failed to fetch customer",
                    validationErrors: [],
                },
            },
            { status: 500 }
        )
    }
}

// PUT /api/v1/finance/customers/[customerId]
export async function PUT(request: NextRequest, context: RouteContext) {
    try {
        const { customerId } = await context.params
        const body = await request.json()
        const metadata = createMetadataFromRequest(request)
        const client = getCustomerClient()
        const response = await client.updateCustomer({ ...body, customerId: Number(customerId) }, metadata)

        return NextResponse.json({
            base: response.base,
            data: response.data,
        })
    } catch (error) {
        if (isGrpcError(error)) return handleGrpcError(error)
        console.error("Error updating customer:", error)
        return NextResponse.json(
            {
                base: {
                    isSuccess: false,
                    statusCode: "500",
                    message: "Failed to update customer",
                    validationErrors: [],
                },
            },
            { status: 500 }
        )
    }
}

// DELETE /api/v1/finance/customers/[customerId] - Deactivate (NOT a hard delete).
// Calls DeactivateCustomer, which only flips ces_is_active to false — the row
// and its history are retained. There is deliberately no hard-delete RPC.
export async function DELETE(request: NextRequest, context: RouteContext) {
    try {
        const { customerId } = await context.params
        const metadata = createMetadataFromRequest(request)
        const client = getCustomerClient()
        const response = await client.deactivateCustomer({ customerId: Number(customerId) }, metadata)

        return NextResponse.json({
            base: response.base,
            data: response.data,
        })
    } catch (error) {
        if (isGrpcError(error)) return handleGrpcError(error)
        console.error("Error deactivating customer:", error)
        return NextResponse.json(
            {
                base: {
                    isSuccess: false,
                    statusCode: "500",
                    message: "Failed to deactivate customer",
                    validationErrors: [],
                },
            },
            { status: 500 }
        )
    }
}
