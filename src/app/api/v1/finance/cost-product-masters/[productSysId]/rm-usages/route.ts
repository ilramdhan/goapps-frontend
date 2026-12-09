// GET parents (products) whose routing consumes this product as RM.
import { NextRequest, NextResponse } from "next/server"
import { getCostProductMasterClient, createMetadataFromRequest, isGrpcError, handleGrpcError } from "@/lib/grpc"

type RouteContext = { params: Promise<{ productSysId: string }> }

const badRequest = (message: string) =>
  NextResponse.json({ base: { isSuccess: false, statusCode: "400", message, validationErrors: [] }, data: [] }, { status: 400 })

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const { productSysId } = await params
    const id = Number(productSysId)
    if (!Number.isInteger(id) || id <= 0) return badRequest("Invalid productSysId")
    const { searchParams } = new URL(request.url)
    const metadata = createMetadataFromRequest(request)
    const response = await getCostProductMasterClient().listCostProductRmUsages(
      {
        productSysId: id,
        search: searchParams.get("search") || "",
        includeInactive: (searchParams.get("includeInactive") || searchParams.get("include_inactive")) === "true",
        pagination: {
          page: Math.max(1, Math.trunc(Number(searchParams.get("page"))) || 1),
          // Backend caps at 200; clamp here too so bad input never reaches gRPC.
          pageSize: Math.min(200, Math.max(1, Math.trunc(Number(searchParams.get("pageSize") || searchParams.get("page_size"))) || 20)),
        },
      },
      metadata,
    )
    return NextResponse.json({ base: response.base, data: response.data ?? [], pagination: response.pagination })
  } catch (error) {
    if (isGrpcError(error)) return handleGrpcError(error)
    return NextResponse.json(
      { base: { isSuccess: false, statusCode: "500", message: "Failed to list RM usages", validationErrors: [] }, data: [] },
      { status: 500 },
    )
  }
}
